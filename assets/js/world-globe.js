let THREE;
let Globe;
let solar;

(() => {
  const viewport = document.getElementById('world-viewport');
  if (!viewport) return;

  const loadingEl = document.getElementById('world-loading');
  const ipStatusEl = document.getElementById('world-ip-status');
  const countryNameEl = document.getElementById('world-country-name');
  const clockEl = document.getElementById('world-utc-clock');
  const mobile = window.matchMedia('(max-width: 700px)').matches;
  const dayTextureUrl = 'https://cdn.jsdelivr.net/npm/three-globe/example/img/earth-day.jpg';
  const nightTextureUrl = 'https://cdn.jsdelivr.net/npm/three-globe/example/img/earth-night.jpg';
  const countryDataUrls = [
    'https://raw.githubusercontent.com/vasturiano/globe.gl/master/example/datasets/ne_110m_admin_0_countries.geojson',
    'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson'
  ];

  let globe;
  let globeMaterial;
  let selectedCountry = null;
  let visitorLocation = null;
  let countryFeatures = [];
  let solarTimer = 0;
  let clockTimer = 0;
  let resizeObserver;
  let failed = false;

  const strings = () => {
    const en = document.documentElement.lang === 'en';
    return en ? {
      locating: 'Locating your approximate IP region…',
      location: (country) => `Your approximate IP location: ${country}`,
      noLocation: 'IP location could not be detected',
      selected: 'Click a country to explore',
      country: (name) => name,
      loading: 'Preparing the Earth…',
      unavailable: 'The interactive globe could not be loaded. Please check your internet connection.',
      utc: (date) => `UTC ${date}`
    } : {
      locating: 'IP konumun aranıyor…',
      location: (country) => `IP konumun: ${country}`,
      noLocation: 'IP konumu tespit edilemedi',
      selected: 'Keşfetmek için bir ülkeye tıkla',
      country: (name) => name,
      loading: 'Dünya hazırlanıyor…',
      unavailable: 'Etkileşimli Dünya yüklenemedi. İnternet bağlantını kontrol et.',
      utc: (date) => `UTC ${date}`
    };
  };

  function setLoading(message, hide = false) {
    if (!loadingEl) return;
    loadingEl.textContent = message;
    loadingEl.classList.toggle('is-hidden', hide);
  }

  function normalizeCountryName(feature) {
    const p = feature?.properties || {};
    return p.ADMIN || p.NAME_EN || p.NAME || p.name || p.SOVEREIGNT || 'Unknown country';
  }

  function sunPositionAt(date) {
    const dayStart = new Date(date.getTime()).setUTCHours(0, 0, 0, 0);
    const t = solar.century(date);
    const longitude = (dayStart - date.getTime()) / 864e5 * 360 - 180;
    return [longitude - solar.equationOfTime(t) / 4, solar.declination(t)];
  }

  function updateSun() {
    const current = new Date();
    if (globeMaterial && solar) {
      globeMaterial.uniforms.sunPosition.value.set(...sunPositionAt(current));
    }
    if (clockEl) clockEl.textContent = strings().utc(current.toLocaleString(document.documentElement.lang === 'en' ? 'en-US' : 'tr-TR', {
      timeZone: 'UTC', hour: '2-digit', minute: '2-digit', second: '2-digit',
      day: '2-digit', month: 'short', year: 'numeric', hour12: false
    }));
  }

  function updateGlobeRotation(view = null) {
    if (!globe || !globeMaterial) return;
    const pov = view || globe.pointOfView();
    globeMaterial.uniforms.globeRotation.value.set(pov.lng || 0, pov.lat || 0);
  }

  async function fetchWithTimeout(url, options = {}, timeoutMs = 10000) {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { ...options, signal: controller.signal });
    } finally {
      window.clearTimeout(timeout);
    }
  }

  function createDayNightMaterial(dayTexture, nightTexture) {
    dayTexture.colorSpace = THREE.SRGBColorSpace;
    nightTexture.colorSpace = THREE.SRGBColorSpace;
    dayTexture.anisotropy = 4;
    nightTexture.anisotropy = 4;

    const vertexShader = `
      varying vec3 vNormal;
      varying vec2 vUv;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `;

    const fragmentShader = `
      #define PI 3.141592653589793
      uniform sampler2D dayTexture;
      uniform sampler2D nightTexture;
      uniform vec2 sunPosition;
      uniform vec2 globeRotation;
      varying vec3 vNormal;
      varying vec2 vUv;
      float toRad(float angle) { return angle * PI / 180.0; }
      vec3 polarToCartesian(vec2 point) {
        float theta = toRad(90.0 - point.x);
        float phi = toRad(90.0 - point.y);
        return vec3(sin(phi) * cos(theta), cos(phi), sin(phi) * sin(theta));
      }
      void main() {
        float invLon = toRad(globeRotation.x);
        float invLat = -toRad(globeRotation.y);
        mat3 rotX = mat3(
          1.0, 0.0, 0.0,
          0.0, cos(invLat), -sin(invLat),
          0.0, sin(invLat), cos(invLat)
        );
        mat3 rotY = mat3(
          cos(invLon), 0.0, sin(invLon),
          0.0, 1.0, 0.0,
          -sin(invLon), 0.0, cos(invLon)
        );
        vec3 sunDirection = normalize(rotX * rotY * polarToCartesian(sunPosition));
        float lightLevel = dot(normalize(vNormal), sunDirection);
        float dayBlend = smoothstep(-0.13, 0.18, lightLevel);
        vec4 dayColor = texture2D(dayTexture, vUv);
        vec4 nightColor = texture2D(nightTexture, vUv);
        vec3 surface = mix(nightColor.rgb, dayColor.rgb, dayBlend);
        float twilight = 1.0 - smoothstep(0.0, 0.22, abs(lightLevel));
        surface += vec3(0.035, 0.018, 0.075) * twilight;
        gl_FragColor = vec4(surface, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `;

    return new THREE.ShaderMaterial({
      uniforms: {
        dayTexture: { value: dayTexture },
        nightTexture: { value: nightTexture },
        sunPosition: { value: new THREE.Vector2() },
        globeRotation: { value: new THREE.Vector2() }
      },
      vertexShader,
      fragmentShader,
      toneMapped: true
    });
  }

  async function fetchCountries() {
    for (const url of countryDataUrls) {
      try {
        const response = await fetchWithTimeout(url, { cache: 'force-cache' }, 12000);
        if (!response.ok) continue;
        const data = await response.json();
        if (Array.isArray(data.features) && data.features.length) return data.features;
      } catch (error) {
        console.warn('Country map source unavailable:', url, error);
      }
    }
    throw new Error('Country boundary data could not be loaded.');
  }

  function showCountry(feature, coords) {
    if (!feature) return;
    selectedCountry = feature;
    const name = normalizeCountryName(feature);
    if (countryNameEl) countryNameEl.textContent = name;
    if (globe) {
      globe.polygonCapColor((item) => item === selectedCountry ? 'rgba(245, 65, 102, 0.22)' : 'rgba(0, 0, 0, 0.001)');
      if (coords && Number.isFinite(coords.lat) && Number.isFinite(coords.lng)) {
        globe.pointOfView({ lat: coords.lat, lng: coords.lng, altitude: globe.pointOfView().altitude }, 650);
      }
    }
  }

  async function detectVisitor() {
    const candidates = [
      async () => {
        const response = await fetchWithTimeout('https://ipwho.is/', { cache: 'no-store' }, 8000);
        if (!response.ok) throw new Error('IP lookup failed');
        const data = await response.json();
        if (!data.success || !Number.isFinite(data.latitude) || !Number.isFinite(data.longitude)) throw new Error('No location');
        return { lat: data.latitude, lng: data.longitude, country: data.country || data.country_name || 'Unknown', code: data.country_code || '' };
      },
      async () => {
        const response = await fetchWithTimeout('https://ipapi.co/json/', { cache: 'no-store' }, 8000);
        if (!response.ok) throw new Error('IP lookup failed');
        const data = await response.json();
        if (!Number.isFinite(data.latitude) || !Number.isFinite(data.longitude)) throw new Error('No location');
        return { lat: data.latitude, lng: data.longitude, country: data.country_name || 'Unknown', code: data.country_code || '' };
      }
    ];

    for (const lookup of candidates) {
      try {
        return await lookup();
      } catch (error) {
        console.warn('Visitor IP geolocation unavailable:', error);
      }
    }
    throw new Error('Unable to determine visitor location.');
  }

  function findIpCountry(location) {
    if (!location || !countryFeatures.length) return null;
    const wanted = String(location.code || '').toUpperCase();
    if (wanted) {
      const match = countryFeatures.find((feature) => {
        const p = feature.properties || {};
        return String(p.ISO_A2 || p.ISO_A2_EH || p.ADM0_A3 || '').toUpperCase() === wanted;
      });
      if (match) return match;
    }
    const normalized = String(location.country || '').toLowerCase();
    return countryFeatures.find((feature) => normalizeCountryName(feature).toLowerCase() === normalized) || null;
  }

  async function initialize() {
    try {
      // Load dependencies at runtime so a blocked CDN can be handled gracefully.
      const [threeModule, globeModule, solarModule] = await Promise.all([
        import('three'),
        import('https://esm.sh/globe.gl?external=three'),
        import('https://esm.sh/solar-calculator')
      ]);
      THREE = threeModule;
      Globe = globeModule.default;
      solar = solarModule;
      globe = new Globe(viewport, {
        rendererConfig: {
          alpha: true,
          antialias: !mobile,
          powerPreference: 'high-performance'
        },
        animateIn: true,
        waitForGlobeReady: false
      });

      const height = Math.max(420, viewport.clientHeight || 620);
      globe.width(viewport.clientWidth || 960)
        .height(height)
        .backgroundColor('rgba(0,0,0,0)')
        .showAtmosphere(true)
        .atmosphereColor('#9a6cff')
        .atmosphereAltitude(0.16);

      const renderer = globe.renderer();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.15 : 1.6));
      renderer.setClearColor(0x000000, 0);
      globe.controls().enableDamping = true;
      globe.controls().dampingFactor = 0.075;
      globe.controls().enablePan = false;
      globe.controls().minDistance = 145;
      globe.controls().maxDistance = 580;
      globe.controls().rotateSpeed = 0.58;
      globe.controls().zoomSpeed = 0.72;
      globe.pointOfView({ lat: 17, lng: 8, altitude: mobile ? 1.75 : 1.55 }, 0);

      globe.scene().add(new THREE.AmbientLight(0xc7b6ff, 0.45));
      globe.scene().add(new THREE.DirectionalLight(0xffffff, 0.28));

      const textureLoader = new THREE.TextureLoader();
      textureLoader.setCrossOrigin('anonymous');
      const textures = await Promise.allSettled([
        textureLoader.loadAsync(dayTextureUrl),
        textureLoader.loadAsync(nightTextureUrl)
      ]);
      if (textures.every((result) => result.status === 'fulfilled')) {
        globeMaterial = createDayNightMaterial(textures[0].value, textures[1].value);
        globe.globeMaterial(globeMaterial);
        updateSun();
      } else {
        console.warn('Earth textures unavailable; using the built-in globe material.');
      }

      globe.onZoom(updateGlobeRotation);
      updateGlobeRotation();

      const countryPromise = fetchCountries().then((features) => {
        countryFeatures = features.filter((feature) => feature.geometry && ['Polygon', 'MultiPolygon'].includes(feature.geometry.type));
        globe.polygonsData(countryFeatures)
          .polygonAltitude(0.0018)
          .polygonCapColor(() => 'rgba(0, 0, 0, 0.001)')
          .polygonSideColor(() => 'rgba(0, 0, 0, 0.001)')
          .polygonStrokeColor(() => 'rgba(190, 164, 255, 0.48)')
          .polygonLabel((feature) => `<div class="world-country-tooltip">${normalizeCountryName(feature)}</div>`)
          .polygonsTransitionDuration(0)
          .onPolygonClick((feature, event, coords) => showCountry(feature, coords))
          .onPolygonHover((feature) => {
            viewport.style.cursor = feature ? 'pointer' : 'grab';
          });
        return features;
      });

      const locationPromise = detectVisitor().then((location) => {
        visitorLocation = location;
        globe.pointsData([{ lat: location.lat, lng: location.lng }])
          .pointLat('lat')
          .pointLng('lng')
          .pointColor(() => '#ff315d')
          .pointAltitude(0.016)
          .pointRadius(0.46)
          .pointResolution(18)
          .pointsMerge(false);
        globe.ringsData([{ lat: location.lat, lng: location.lng }])
          .ringColor(() => 'rgba(255, 50, 91, 0.88)')
          .ringAltitude(0.008)
          .ringMaxRadius(3.3)
          .ringPropagationSpeed(1.35)
          .ringRepeatPeriod(1050);
        if (ipStatusEl) ipStatusEl.textContent = strings().location(location.country);
        globe.pointOfView({ lat: location.lat, lng: location.lng, altitude: mobile ? 1.9 : 1.65 }, 1500);
        return location;
      }).catch((error) => {
        console.warn(error);
        if (ipStatusEl) ipStatusEl.textContent = strings().noLocation;
        return null;
      });

      await Promise.allSettled([countryPromise, locationPromise]);
      if (visitorLocation) {
        const ipCountry = findIpCountry(visitorLocation);
        if (ipCountry && countryNameEl && countryNameEl.textContent === strings().selected) {
          countryNameEl.textContent = normalizeCountryName(ipCountry);
        }
      }
      setLoading('', true);
      updateSun();
      solarTimer = window.setInterval(updateSun, 60 * 1000);
      clockTimer = window.setInterval(updateSun, 1000);

      resizeObserver = new ResizeObserver(() => {
        if (!globe) return;
        const width = Math.max(1, viewport.clientWidth);
        const height = Math.max(420, viewport.clientHeight || 620);
        globe.width(width).height(height);
      });
      resizeObserver.observe(viewport);
    } catch (error) {
      failed = true;
      console.error('VEX7 Labs world globe initialization failed:', error);
      viewport.classList.add('world-failed');
      viewport.innerHTML = '<div class="world-fallback" role="img" aria-label="Dünya küresi görseli"><div class="world-fallback-orb"><span></span></div><strong>Dünya görünümü</strong><small>3D harita bağlantısı şu anda kullanılamıyor.</small></div>';
      if (ipStatusEl) ipStatusEl.textContent = strings().noLocation;
      if (loadingEl) loadingEl.classList.add('is-hidden');
    }
  }

  window.addEventListener('nightfox:languagechange', () => {
    if (ipStatusEl) ipStatusEl.textContent = visitorLocation ? strings().location(visitorLocation.country) : strings().locating;
    if (countryNameEl && !selectedCountry) countryNameEl.textContent = strings().selected;
    if (failed) setLoading(strings().unavailable, false);
    else if (!globeMaterial) setLoading(strings().loading, false);
    updateSun();
  });

  if (ipStatusEl) ipStatusEl.textContent = strings().locating;
  if (countryNameEl) countryNameEl.textContent = strings().selected;
  setLoading(strings().loading, false);
  initialize();

  window.addEventListener('beforeunload', () => {
    window.clearInterval(solarTimer);
    window.clearInterval(clockTimer);
    resizeObserver?.disconnect();
  });
})();
