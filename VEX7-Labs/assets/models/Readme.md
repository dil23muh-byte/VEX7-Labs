# VEX7 Labs model assets

The homepage starfield uses `milky-way-background.glb` where supported by the background renderer.
The interactive Earth is rendered as a real-time 3D globe by `assets/js/world-globe.js` using Three.js and globe.gl. It does not load an `Earth.glb` file: country borders, day/night textures, the approximate visitor marker and country selection are layered onto the globe at runtime.
