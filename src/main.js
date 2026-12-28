import { initAuth } from "./auth-ui.js";
import { getSession, logout } from "./auth.js";
import { startLive } from "./liveClient.js";

const app = document.querySelector("#app");

app.innerHTML = `
<style>
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');
*{box-sizing:border-box}
body{margin:0;background:#080b14;color:#f4f6ff;font-family:Inter,sans-serif}
button{font:inherit}
.shell{min-height:100vh;padding:24px;max-width:1000px;margin:auto}
.top{display:flex;align-items:center;justify-content:space-between}
.brand{display:flex;align-items:center;gap:12px}
.logo{width:42px;height:42px;border-radius:14px;background:linear-gradient(135deg,#7c5cff,#18c8d8);display:grid;place-items:center;font-weight:900}
.brand h2{font-size:17px;margin:0;letter-spacing:1px}
.brand p{font-size:11px;color:#8992aa;margin:4px 0 0}
.status{font-size:12px;color:#9ba6bb;border:1px solid #252d40;padding:9px 13px;border-radius:30px}
.status i{display:inline-block;width:7px;height:7px;background:#7e8799;border-radius:50%;margin-right:7px}
.hero{text-align:center;margin:70px auto 32px}
.tag{font-size:11px;color:#9d8cff;letter-spacing:3px;font-weight:700}
.hero h1{font-size:clamp(32px,7vw,56px);margin:15px 0 10px;letter-spacing:-2px}
.hero h1 span{background:linear-gradient(90deg,#9c83ff,#4bd8e8);background-clip:text;color:transparent}
.hero p{color:#8d96aa;font-size:14px;line-height:1.7}
.panel{max-width:690px;margin:auto;background:linear-gradient(145deg,#111827,#0d1220);border:1px solid #242d42;border-radius:26px;padding:28px;box-shadow:0 25px 80px #0005}
.orb-wrap{display:grid;place-items:center;padding:25px 0}
.orb{width:155px;height:155px;border-radius:50%;display:grid;place-items:center;background:radial-gradient(circle at 35% 30%,#7e70ff,#283b80 55%,#10172b);box-shadow:0 0 55px #675bff55,inset 0 0 25px #ffffff22;transition:.3s}
.orb.active{animation:pulse 2s infinite;box-shadow:0 0 75px #4bd8e888}
.orb span{font-size:43px;font-weight:800}
@keyframes pulse{50%{transform:scale(1.06);box-shadow:0 0 90px #4bd8e8aa}}
.state{text-align:center;color:#aeb7ca;font-size:13px;margin:8px}
.controls{display:flex;justify-content:center;gap:12px;margin:25px 0}
.btn{border:0;border-radius:14px;padding:14px 22px;font-weight:700;cursor:pointer}
.start{background:linear-gradient(100deg,#8269ff,#39c6db);color:#fff;min-width:190px}
.stop{background:#242d40;color:#fff}
.btn:disabled{opacity:.45;cursor:not-allowed}
.transcript{border-top:1px solid #263047;padding-top:20px;margin-top:20px}
.transcript h3{font-size:12px;color:#9ca8c0;letter-spacing:1px}
.messages{height:150px;overflow:auto;color:#cbd3e4;font-size:13px;line-height:1.7}
.empty{color:#66718a;text-align:center;padding-top:40px}
.msg{padding:9px 12px;background:#171f31;border-radius:12px;margin:8px 0;overflow-wrap:anywhere}
.msg b{color:#8d9aff}
.note{text-align:center;color:#626e86;font-size:11px;margin-top:20px;line-height:1.6}
@media(max-width:600px){.shell{padding:17px}.hero{margin:55px auto 25px}.panel{padding:20px 15px}.orb{width:135px;height:135px}.controls{flex-direction:column}.btn{width:100%}}
</style>
<div class="shell">
<header class="top">
  <div class="brand">
    <div class="logo">K</div>
    <div><h2>KRYLO LIVE</h2><p>REAL-TIME AI VOICE</p></div>
  </div>
  <div class="status" id="status"><i></i>Belum terhubung</div>
  <button id="logout" class="btn stop" style="padding:9px 14px">Logout</button>
</header>
<section class="hero">
  <div class="tag">NEXT GENERATION AI</div>
  <h1>Talk with <span>KRYLO</span></h1>
  <p>Ngobrol langsung dengan KRYLO melalui suara.<br>Bicara secara natural.</p>
</section>
<main class="panel">
<div class="orb-wrap"><div class="orb" id="orb"><span>K</span></div></div>
  <div class="state" id="state">KRYLO siap mendengarkan.</div>
  <div class="controls">
    <button class="btn start" id="start">▶ Mulai Percakapan</button>
    <button class="btn stop" id="stop" disabled>■ Akhiri</button>
  </div>
  <section class="transcript">
    <h3>LIVE TRANSCRIPT</h3>
    <div class="messages" id="messages"><div class="empty">Percakapan akan muncul di sini.</div></div>
  </section>
  <div class="note">Mikrofon hanya aktif setelah tombol mulai ditekan.<br>KRYLO LIVE menggunakan koneksi suara real-time.</div>
  <audio id="remoteAudio" autoplay playsinline></audio>
</main>
</div>`;


const $ = id => document.getElementById(id);

let active = false;
let liveSession = null;
let currentAIMessage = null;

function setStatus(text, connected = false) {
  $("status").innerHTML =
    `<i style="background:${connected ? "#43d9a0" : "#7e8799"}"></i>${text}`;
}

function addMessage(role, text) {
  const box = $("messages");
  if (box.querySelector(".empty")) box.innerHTML = "";

  const item = document.createElement("div");
  item.className = "msg";

  const title = document.createElement("b");
  title.textContent = role + ": ";

  item.append(title, document.createTextNode(text));
  box.appendChild(item);
  box.scrollTop = box.scrollHeight;
  return item;
}

function stopConversation() {
  active = false;

  const session = liveSession;
  liveSession = null;

  if (session) session.stop();

  $("orb").classList.remove("active");
  $("state").textContent = "Percakapan berakhir.";
  $("start").disabled = false;
  $("stop").disabled = true;
  setStatus("Terputus");
}

async function startConversation() {
  if (active) return;

  $("start").disabled = true;
  $("stop").disabled = false;
  $("state").textContent = "Memulai KRYLO LIVE...";
  setStatus("Menghubungkan");

  try {
    const session = await getSession();

    if (!session?.access_token) {
      throw new Error("Silakan login terlebih dahulu.");
    }

    currentAIMessage = null;

    const live = await startLive({
      audioElement: $("remoteAudio"),

      onStatus: text => {
        $("state").textContent = text;

        const connected = text.toLowerCase().includes("terhubung");
        setStatus(text, connected);

        if (connected) {
          active = true;
          $("orb").classList.add("active");
        }
      },

      onText: text => {
        if (!currentAIMessage) {
          currentAIMessage = addMessage("KRYLO", "");
        }

        currentAIMessage.appendChild(document.createTextNode(text));

        const box = $("messages");
        box.scrollTop = box.scrollHeight;
      }
    });

    liveSession = live;
    active = true;
    $("orb").classList.add("active");

  } catch (error) {
    active = false;
    liveSession = null;

    $("orb").classList.remove("active");
    $("state").textContent = error.message || "Gagal memulai percakapan.";
    $("start").disabled = false;
    $("stop").disabled = true;
    setStatus("Gangguan");
  }
}

$("start").addEventListener("click", startConversation);
$("stop").addEventListener("click", stopConversation);
$("logout").addEventListener("click", async () => {
  $("logout").disabled = true;
  try {
    stopConversation();
    await logout();
    location.reload();
  } catch (error) {
    $("state").textContent = error.message || "Gagal logout.";
    $("logout").disabled = false;
  }
});

initAuth(() => {
  console.log("KRYLO LIVE: pengguna berhasil login.");
}).catch(error => {
  console.error("KRYLO AUTH:", error);
});
