import { login, register, getSession, logout } from "./auth.js";

export async function initAuth(onAuthenticated) {
  const app = document.querySelector("#app");

  const style = document.createElement("style");
  style.textContent = `
    .auth-screen {
      position: fixed;
      inset: 0;
      z-index: 99999;
      min-height:100vh; display:grid; place-items:center;
      padding:20px; background:#080b14; color:#f4f6ff;
      font-family:Inter,sans-serif;
    }
    .auth-card {
      width:100%; max-width:410px; padding:28px;
      background:#111827; border:1px solid #29334a;
      border-radius:22px;
    }
    .auth-card h2 { margin-top:0; }
    .auth-card p { color:#929db3; font-size:13px; line-height:1.6; }
    .auth-card input {
      width:100%; padding:14px; margin:7px 0;
      border:1px solid #303b53; border-radius:12px;
      background:#080d19; color:white; outline:none;
    }
    .auth-card button {
      width:100%; padding:14px; margin-top:12px;
      border:0; border-radius:12px; font-weight:700;
      background:linear-gradient(100deg,#8269ff,#39c6db);
      color:white; cursor:pointer;
    }
    .auth-switch { text-align:center; cursor:pointer; }
    .auth-error { color:#ff8c9a !important; }
  `;
  document.head.appendChild(style);

  if (session) {
  onAuthenticated(session);
  return;
}let session = null;
let sessionError = "";

try {
  session = await getSession();
} catch (error) {
  sessionError = error.message || "Gagal memeriksa sesi Supabase.";
}

if (session) {
  onAuthenticated(session);
  return;
}

  const overlay = document.createElement("div");
  overlay.innerHTML = `
    <section class="auth-screen">
      <div class="auth-card">
        <h2>KRYLO LIVE</h2>
        <p id="auth-desc">Masuk untuk melanjutkan percakapan.</p>
        <form id="auth-form">
          <input id="auth-email" type="email"
            placeholder="Alamat email" required>
          <input id="auth-password" type="password"
            placeholder="Password (minimal 8 karakter)"
            minlength="8" required>
          <button id="auth-submit">MASUK</button>
        </form>
        <p class="auth-switch" id="auth-switch">
          Belum punya akun? Daftar
        </p>
        <p id="auth-message"></p>
      </div>
    </section>
  `;
  document.body.appendChild(overlay);
  let mode = "login";

  const form = document.querySelector("#auth-form");
  const message = document.querySelector("#auth-message");
 if (sessionError) {
  message.textContent = "Info Supabase: " + sessionError;
  message.className = "auth-error";
}

  document.querySelector("#auth-switch").onclick = () => {
    mode = mode === "login" ? "register" : "login";
    document.querySelector("#auth-desc").textContent =
      mode === "login" ? "Masuk ke akun KRYLO LIVE." :
      "Buat akun KRYLO LIVE.";
    document.querySelector("#auth-submit").textContent =
      mode === "login" ? "MASUK" : "DAFTAR";
    document.querySelector("#auth-switch").textContent =
      mode === "login" ? "Belum punya akun? Daftar" :
      "Sudah punya akun? Masuk";
    message.textContent = "";
  };

  form.onsubmit = async event => {
    event.preventDefault();
    const email = document.querySelector("#auth-email").value.trim();
    const password = document.querySelector("#auth-password").value;
    const button = document.querySelector("#auth-submit");

    button.disabled = true;
    message.textContent = "Memproses...";
    message.className = "";

    try {
      if (mode === "login") {
        const data = await login(email, password);
        if (!data.session) throw new Error("Sesi login belum tersedia.");
        overlay.remove();
        onAuthenticated(data.session);
      } else {
        const data = await register(email, password);
        message.textContent = data.session
          ? "Pendaftaran berhasil."
          : "Cek email untuk konfirmasi akun.";
      }
    } catch (error) {
      message.textContent = error.message || "Terjadi kesalahan.";
      message.className = "auth-error";
    } finally {
      button.disabled = false;
    }
  };
}
