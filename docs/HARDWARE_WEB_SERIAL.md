# Wayhome hardware to website prototype

The `/hardware` page reads telemetry directly from an attached USB serial device in a desktop browser. Data stays in that browser tab; it is not uploaded to Supabase or shared with trip viewers.

## Browser connection

1. Flash `firmware/wayhome_usb_prototype.ino` to the ESP32 using Arduino IDE or Arduino CLI. Install the `TinyGPSPlus` library first. SMS is intentionally disabled in this prototype firmware.
2. Connect the locket by USB and close Arduino Serial Monitor or any other program using the port.
3. Open Wayhome on the same computer in a desktop Chromium browser at `http://localhost:3000/hardware` or an HTTPS deployment.
4. Select **Connect locket**, then choose the Silicon Labs CP210x device. Windows previously listed it as COM6, but the port number can change.
5. The page opens the port at 115200 baud and waits for newline-separated JSON telemetry. The firmware initializes and registers the modem before starting its monitoring loop, so initial telemetry can take a few minutes.

The browser asks for permission after the user selects Connect. A disconnect button closes the port. Web Serial is not a cross-browser or mobile-web integration; Chrome documents it for desktop platforms and requires a user gesture to request a serial port.

## Firmware message format

The firmware writes one JSON object followed by `\n` for each update. For example:

```json
{"type":"wayhome.telemetry","state":"ready","gpsFix":true,"lat":12.345678,"lng":76.543210,"accuracyMeters":null,"soundLevel":312,"modemReady":true}
```

Supported fields:

- `type`: exactly `wayhome.telemetry`
- `state`: `ready`, `alert`, or `offline`
- `gpsFix`: true only when GPS reports a fresh valid fix
- `lat`, `lng`: numbers when `gpsFix` is true, otherwise `null`
- `accuracyMeters`, `soundLevel`: number or `null`
- `modemReady`: true only after the modem is ready for use

The USB prototype sketch emits this frame about once per second after initialization, and immediately when an SOS starts or ends. The page ignores other human-readable debug lines. GPS coordinates appear after the GPS module gets a fresh fix; this can take time and usually works best outdoors with a clear sky view. Do not print phone numbers, message bodies, authentication tokens, or SIM credentials in telemetry.

## Board compatibility

The photos show a development board consistent with the classic ESP32 layout, and the sketch pin map uses GPIO32, GPIO33, GPIO34 and UART2. They do not establish the exact ESP32 module or board revision. Confirm the module marking before flashing. This sketch is not for an ESP32-C3; if the module marking says ESP32-C3, stop and adapt the pin/UART map first. The USB CP210x identifies the USB serial bridge, not the ESP32 chip.

## Current limits

- The website reads only data over the local USB cable. It does not send SMS or share a live trip.
- The prototype firmware copy emits telemetry, but the website will show no readings until the sketch is compiled and flashed to the physical board.
- A connected USB port does not prove that GPS, modem, sound sensor, buzzer, battery or button wiring is correct.
- Remote live trip sharing needs a separate authenticated device-to-backend path; USB data is visible only on the connected computer.
