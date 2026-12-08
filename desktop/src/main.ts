import { invoke } from "@tauri-apps/api/core";
import { voices } from "../../integrations/vencord/voices";
import "./style.css";

const order = ["sebastien","skye","space_bunny","axel","villain","tunes","justus","solara","megaphone","robot","ghost","quinn","harper","cave","deepfried"];
const filters = [...voices].sort((a,b) => order.indexOf(a.id) - order.indexOf(b.id));
const neural = new Set(["sebastien","skye","axel","justus","solara","quinn","harper"]);
const names: Record<string,string> = {space_bunny:"space-bunny",villain:"villain",tunes:"tunes"};
const app = document.querySelector<HTMLElement>("#app")!;
app.innerHTML = `
  <header><div class="brand"><img src="/icon.png" alt=""/> Flamingo <span>Desktop</span></div><div class="version">0.1.0 preview</div></header>
  <main><section class="filters-panel"><div class="section-title"><h1>Voice Filters</h1><p>Choose how you want to sound</p></div>
  <div class="search-wrap"><input id="search" type="search" placeholder="Search Voice Filters" aria-label="Search Voice Filters" /></div>
  <div class="flamingo-grid" id="filters"></div>
  <div class="flamingo-active" id="active"><div class="empty">Select a voice filter</div></div>
  <p class="footnote">Neural voices are displayed for reference; this preview supports DSP processing only.</p></section>
  <aside class="settings"><h2>Audio settings</h2><p class="muted">The native engine loads automatically from the application folder.</p>
  <div class="engine"><span class="indicator"></span><span id="engine-status">Checking native engine...</span></div>
  <label for="input-device">Microphone</label><select id="input-device"></select>
  <label for="output-device">Output device</label><select id="output-device"></select>
  <button class="secondary" id="refresh-devices">Refresh devices</button>
  <div class="actions"><button id="start-audio">Start voice changer</button><button class="secondary" id="stop-audio">Stop</button></div>
  <p id="audio-status" class="muted">Stopped</p>
  <div class="hint">For Discord, send audio to VB-CABLE Input, then select VB-CABLE Output as your Discord microphone. Requires 48 kHz float32 devices.</div>
  </aside></main>`;

const cards = document.querySelector<HTMLElement>("#filters")!;
const active = document.querySelector<HTMLElement>("#active")!;
const status = document.querySelector<HTMLElement>("#audio-status")!;
const input = document.querySelector<HTMLSelectElement>("#input-device")!;
const output = document.querySelector<HTMLSelectElement>("#output-device")!;
let selected: string | null = null;
let preview: HTMLAudioElement | null = null;
let playing: string | null = null;
let running = false;

function render() {
  const query = document.querySelector<HTMLInputElement>("#search")!.value.toLowerCase();
  cards.replaceChildren();
  for (const voice of filters.filter(v => (v.id === "villain" ? "Cyber Boss" : v.name).toLowerCase().includes(query))) {
    const card = document.createElement("div");
    card.className = "flamingo-card";
    const button = document.createElement("button");
    button.className = "flamingo-selector";
    button.setAttribute("aria-pressed", String(selected === voice.id));
    button.innerHTML = `<span class="portrait" style="background:radial-gradient(at 50% 100%,${voice.colors[1]}99,transparent),radial-gradient(at 0 50%,${voice.colors[0]}55,transparent)"><img src="${voice.icon}" alt="" class="flamingo-thumb flamingo-thumb-${voice.id}" /></span><span class="voice-name">${voice.id === "villain" ? "Cyber Boss" : voice.name}</span>${neural.has(voice.id) ? '<span class="neural-tag">Neural</span>' : ''}`;
    button.onclick = () => {
      if (running) { status.textContent = "Stop audio before switching filters"; return; }
      if (neural.has(voice.id)) { status.textContent = "Neural backend is not connected yet"; return; }
      selected = selected === voice.id ? null : voice.id;
      render();
    };
    card.append(button);
    if (voice.preview) {
      const play = document.createElement("button");
      play.className = "preview";
      play.textContent = playing === voice.id ? "■" : "▶";
      play.title = `Preview ${voice.name}`;
      play.onclick = () => {
        preview?.pause();
        if (playing === voice.id) { playing = null; render(); return; }
        preview = new Audio(voice.preview!);
        playing = voice.id;
        preview.onended = () => { playing = null; render(); };
        void preview.play().catch(e => { status.textContent = String(e); playing = null; render(); });
        render();
      };
      card.append(play);
    }
    cards.append(card);
  }
  const voice = filters.find(v => v.id === selected);
  active.replaceChildren();
  if (!voice) { active.innerHTML = '<div class="empty">Select a voice filter</div>'; return; }
  active.style.background = `${voice.splashGradient},${voice.baseColor}`;
  const image = document.createElement("img"); image.src = voice.icon; image.alt = "";
  const description = document.createElement("div"); description.className = "active-label";
  const small = document.createElement("small"); small.textContent = "VOICE FILTER";
  const strong = document.createElement("strong"); strong.textContent = voice.id === "villain" ? "Cyber Boss" : voice.name;
  description.append(small,strong); active.append(image,description);
}
document.querySelector<HTMLInputElement>("#search")!.oninput = render;
render();

type Devices = {inputs: string[]; outputs: string[]};
async function refreshDevices() {
  try {
    const devices = await invoke<Devices>("audio_devices");
    const fill = (element: HTMLSelectElement, values: string[]) => {
      const previous = element.value;
      element.replaceChildren(...values.map(name => { const option = document.createElement("option"); option.value = name; option.textContent = name; return option; }));
      if (values.includes(previous)) element.value = previous;
    };
    fill(input, devices.inputs); fill(output, devices.outputs);
  } catch (error) { status.textContent = String(error); }
}
document.querySelector<HTMLButtonElement>("#refresh-devices")!.onclick = () => void refreshDevices();
document.querySelector<HTMLButtonElement>("#start-audio")!.onclick = async () => {
  if (!selected) { status.textContent = "Select a DSP filter first"; return; }
  try {
    await invoke("start_audio", {path: "", effect: names[selected] ?? selected, input: input.value, output: output.value});
    running = true; status.textContent = `Streaming ${selected} to ${output.value}`;
  } catch (error) { status.textContent = String(error); }
};
document.querySelector<HTMLButtonElement>("#stop-audio")!.onclick = async () => {
  try { await invoke("stop_audio"); running = false; status.textContent = "Stopped"; }
  catch (error) { status.textContent = String(error); }
};
void invoke<string>("engine_status", {path:""}).then(message => {
  document.querySelector<HTMLElement>("#engine-status")!.textContent = message;
  document.querySelector(".indicator")!.classList.add("ready");
}).catch(error => { document.querySelector<HTMLElement>("#engine-status")!.textContent = String(error); });
void refreshDevices();
