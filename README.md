# FIRST LIGHT · Neptune Vanguard

[Play Chapter Zero](https://goddog8787.github.io/relay-zero-nightport/)

A fictional first-person chapter set on Omaha Beach, using original characters. Allow about 3–5 minutes. The tide closes after 15 minutes of active play. Pausing stops the clock.

## The landing

- Answer the lead boat’s lamp to earn an early flare. Keep the marked boat in view while holding Signal.
- Follow the tide marker to the wreck, repel the shore guard and cross the seawall. Signal the engineers at the wire, then take the flag on the ridge.
- Follow the marker down the wooden ramp. The story continues at the pier.

## The second wave

1. The dispatch boat needs a channel. Answer its lamp, clear the quay and light the two offshore buoys in order.
2. The cable crew needs a working shore line. Get the reel from the end of the pier, carry it back and reconnect the signal post.
3. The stores boat faces a second wave of guards. Hold the pier, switch lanterns and guide the boat alongside.

Hold the signal on a boat for two seconds to give it a short burst of speed. The three stars reward answering the lead boat, keeping contact for at least 70% of each boat’s guidance time, and finishing without regrouping. Each difficulty keeps a separate best time on the device. Switch on Veteran before starting a new run for four shore guards and three ridge guards, slower health recovery and a narrower signal window.

## Controls

| Action | Desktop | Phone |
| --- | --- | --- |
| Move and look | WASD and mouse or arrow keys | Left joystick and right-side swipe |
| Fire | Left click or F | Hold Fire and drag to turn |
| Aim | Hold right mouse or toggle Q | Tap Aim |
| Jump / reload | Space / R | Jump / Reload |
| Brace | Hold left Shift | Hold Steady |
| Use flare | X | Flare |
| Signal or use a station | Hold E | Hold the indicated button and drag to turn |

Open Settings to select English or Traditional Chinese, dawn or moonlit lighting, graphics quality, sensitivity, gyroscope, and joystick size, offset or reach. Customize touch controls to drag and resize individual buttons. Layouts are saved on the device.

The game uses Three.js, instanced Tripo models and Rapier boat, cargo and player physics. A Canvas renderer is available when WebGL 2 cannot run. To play a downloaded build, extract the ZIP, run `python -m http.server 8000` in its folder and open `http://localhost:8000`.

The automated mission checks run with Node 22.18 or later using `node tests/mission.mjs`. They cover movement, impacts, combat objectives, interrupted signals, cable progress, harbour arrivals and the time limit.

See vendor/LICENSE, vendor/rapier/LICENSE and TRIPO.md for licenses and asset credits.
