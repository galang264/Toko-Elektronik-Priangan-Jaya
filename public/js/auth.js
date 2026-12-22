
const API = '/api/auth';

function tampilkanPesan(teks, jenis) {
  const el = document.getElementById('pesan');
  if (!el) return;

  el.textContent = teks;
  el.className = `auth-message ${jenis}`;
  el.hidden = false;
}

async function kirim(endpoint, body) {
  const res = await fetch(`${API}/${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.message || 'Terjadi kesalahan. Silakan coba lagi.');
  }

  return data;
}

function pasangForm(id, handler) {
  const form = document.getElementById(id);
  if (!form) return;

  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    const tombol = form.querySelector('button[type="submit"]');
    if (!tombol) return;

    tombol.disabled = true;

    const labelAwal = tombol.textContent;
    tombol.textContent = 'Memproses...';

    try {
      await handler(Object.fromEntries(new FormData(form)), form);
    } catch (error) {
      tampilkanPesan(error.message, 'error');
    } finally {
      tombol.disabled = false;
      tombol.textContent = labelAwal;
    }
  });
}

// REGISTRASI
pasangForm('formRegistrasi', async (data, form) => {
  const { message } = await kirim('register', data);

  tampilkanPesan(
    message || 'Registrasi berhasil. Silakan masuk menggunakan akun baru.',
    'sukses'
  );

  form.reset();

  window.setTimeout(() => {
    window.location.href = '/login.html';
  }, 1600);
});

// LOGIN
pasangForm('formLogin', async ({ username, password }) => {
  const { token, user } = await kirim('login', {
    username,
    password
  });

  if (!token || !user) {
    throw new Error(
      'Respons login tidak lengkap. Silakan hubungi administrator.'
    );
  }

  localStorage.setItem('token', token);
  localStorage.setItem('user', JSON.stringify(user));

  tampilkanPesan(
    'Login berhasil. Mengalihkan ke dashboard...',
    'sukses'
  );

  window.setTimeout(() => {
    window.location.replace('/dashboard.html');
  }, 450);
});

// LUPA PASSWORD - KIRIM OTP KE EMAIL
pasangForm('formLupa', async ({ email }) => {
  const { message } = await kirim('lupa-password', {
    email
  });

  tampilkanPesan(
    message || 'Kode OTP berhasil dikirim. Silakan periksa email Anda.',
    'sukses'
  );

  // Pindah ke halaman input OTP dan password baru
  window.setTimeout(() => {
    window.location.href = '/reset-password.html';
  }, 1500);
});

// RESET PASSWORD - VERIFIKASI OTP
pasangForm('formReset', async ({ token, passwordBaru, konfirmasiPassword }, form) => {

  // Validasi kode OTP
  if (!/^\d{6}$/.test(token)) {
    throw new Error('Kode OTP harus terdiri dari 6 digit angka.');
  }

  // Validasi password
  if (passwordBaru.length < 6) {
    throw new Error('Password baru minimal 6 karakter.');
  }

  // Validasi konfirmasi password
  if (passwordBaru !== konfirmasiPassword) {
    throw new Error('Konfirmasi password tidak sesuai.');
  }

  const { message } = await kirim('reset-password', {
    token,
    passwordBaru
  });

  tampilkanPesan(
    `${message || 'Password berhasil diubah'}. Silakan masuk kembali.`,
    'sukses'
  );

  form.reset();

  window.setTimeout(() => {
    window.location.href = '/login.html';
  }, 1800);
});
