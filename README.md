# FIRST LIGHT: Omaha · 奧馬哈：天光初現

[Play Chapter Zero](https://goddog8787.github.io/relay-zero-nightport/)

A short historical first-person rescue story set on June 6, 1944. The characters and playable events are fictional.

On a computer, use WASD to move, mouse or arrow keys to look, E to assist, and Space to steady. On a phone, rotate to landscape and use the joystick and swipe controls. The game remembers your settings in this browser.

The game opens with a lightweight Canvas renderer and switches to Three.js WebGL 2 when available. Open Settings → Graphics to select an existing quality preset. Rapier WebAssembly simulates gravity, ground and scene collision, and movable crates. See `vendor/LICENSE` for Three.js, `vendor/rapier/LICENSE` for Rapier, and `TRIPO.md` for the coastal scene asset.

The distributed files are ready to serve over HTTP. To play a downloaded copy on a computer with Python, extract the ZIP, open a terminal in the extracted folder and run `python -m http.server 8000`. Visit `http://localhost:8000`.
