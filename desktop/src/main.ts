import { invoke } from "@tauri-apps/api/core";
import "./style.css";

const filters = [
  {id:"cave", name:"Cave"}, {id:"megaphone", name:"Megaphone"},
  {id:"space-bunny", name:"Space Bunny"}, {id:"robot", name:"Robot"},
  {id:"deepfried", name:"Deepfried"}, {id:"villain", name:"Villain"},
  {id:"ghost", name:"Ghost"}, {id:"tunes", name:"Tunetron"}
];
const app = document.querySelector<HTMLElement>("#app")!;
app.innerHTML = `
  <header><span class="brand">FLAMINGO <small>DESKTOP</small></span><span class="version">0.1.0 preview</span></header>
  <section class="intro"><p>LOCAL VOICE PROCESSING</p><h1>Your voice, your filters.</h1><p class="muted">Independent companion for the Flamingo C++ engine.</p></section>
  <section class="panel"><h2>Engine connection</h2><label for="library">Native library path</label><div class="inline"><input id="library" placeholder="/path/to/libflamingo.so or flamingo.dll"/><button id="connect">Check engine</button></div><p id="status" class="muted">Not connected</p></section>
  <section class="panel"><div class="heading"><h2>DSP filters</h2><span>8 effects</span></div><div class="filters">${filters.map(f=>`<button class="filter" data-effect="${f.id}"><span class="dot"></span>${f.name}</button>`).join("")}</div><p id="result" class="muted">Select a filter to test one PCM frame against the native engine.</p></section>
  <section class="panel notice"><h2>Audio routing</h2><p>Live microphone capture and virtual microphone output are not connected in this preview. This interface currently validates the native C API and individual DSP effects.</p></section>
`;
const library = document.querySelector<HTMLInputElement>("#library")!;
const status = document.querySelector<HTMLElement>("#status")!;
const result = document.querySelector<HTMLElement>("#result")!;
document.querySelector<HTMLButtonElement>("#connect")!.onclick = async () => {
  status.textContent = "Checking...";
  try { status.textContent = await invoke<string>("engine_status", {path: library.value}); }
  catch (error) { status.textContent = String(error); }
};
for (const button of Array.from(document.querySelectorAll<HTMLButtonElement>("[data-effect]"))) {
  button.onclick = async () => {
    document.querySelectorAll(".filter").forEach(el => el.classList.remove("selected"));
    button.classList.add("selected");
    result.textContent = "Testing...";
    try { result.textContent = await invoke<string>("test_effect", {path: library.value, effect: button.dataset.effect}); }
    catch (error) { result.textContent = String(error); }
  };
}

type Devices = {inputs: string[]; outputs: string[]};
const routing = document.querySelector<HTMLElement>(".notice")!;
routing.innerHTML = `<h2>Live audio (Windows preview)</h2><p>Select a microphone and a playback destination. For a virtual microphone, select the VB-CABLE playback device (CABLE Input) and choose CABLE Output as the microphone in Discord.</p><div class="routing"><label>Microphone<select id="input-device"></select></label><label>Output / virtual cable<select id="output-device"></select></label></div><div class="inline"><button id="refresh-devices">Refresh devices</button><button id="start-audio">Start audio</button><button id="stop-audio">Stop audio</button></div><p id="audio-status" class="muted">Stopped. Select a DSP filter above.</p><p class="muted">This preview supports only 48 kHz float32 devices and DSP effects that need no external assets. Use headphones to avoid feedback.</p>`;
const inputDevice = document.querySelector<HTMLSelectElement>("#input-device")!;
const outputDevice = document.querySelector<HTMLSelectElement>("#output-device")!;
const audioStatus = document.querySelector<HTMLElement>("#audio-status")!;
let selectedEffect = "megaphone";
for (const button of Array.from(document.querySelectorAll<HTMLButtonElement>("[data-effect]"))) {
  button.addEventListener("click", () => { selectedEffect = button.dataset.effect!; });
}
async function refreshDevices() {
  try {
    const devices = await invoke<Devices>("audio_devices");
    const fill = (element: HTMLSelectElement, values: string[]) => {
      element.replaceChildren(...values.map(name => { const option = document.createElement("option"); option.value = name; option.textContent = name; return option; }));
    };
    fill(inputDevice, devices.inputs);
    fill(outputDevice, devices.outputs);
    audioStatus.textContent = "Devices loaded";
  } catch (error) { audioStatus.textContent = String(error); }
}
document.querySelector<HTMLButtonElement>("#refresh-devices")!.onclick = refreshDevices;
document.querySelector<HTMLButtonElement>("#start-audio")!.onclick = async () => {
  try {
    await invoke("start_audio", {path: library.value, effect: selectedEffect, input: inputDevice.value, output: outputDevice.value});
    audioStatus.textContent = `Streaming ${selectedEffect} to ${outputDevice.value}`;
  } catch (error) { audioStatus.textContent = String(error); }
};
document.querySelector<HTMLButtonElement>("#stop-audio")!.onclick = async () => {
  try { await invoke("stop_audio"); audioStatus.textContent = "Stopped"; }
  catch (error) { audioStatus.textContent = String(error); }
};
void refreshDevices();
