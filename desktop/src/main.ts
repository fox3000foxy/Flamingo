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
