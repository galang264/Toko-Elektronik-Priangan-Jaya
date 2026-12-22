
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { Op } = require('sequelize');

const { User } = require('../models');
const HttpError = require('../utils/HttpError');
const { kirimEmail } = require('../utils/mailer');

const ALLOWED_ROLES = ['owner', 'karyawan', 'pelanggan'];

// =====================================
// VALIDASI REGISTRASI
// =====================================

const formatValid = ({ nama, email, username, password }) =>
  typeof nama === 'string' &&
  nama.trim().length >= 3 &&

  typeof email === 'string' &&
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) &&

  typeof username === 'string' &&
  /^[a-zA-Z0-9_]{4,20}$/.test(username.trim()) &&

  typeof password === 'string' &&
  password.length >= 6;

// =====================================
// REGISTRASI PELANGGAN
// =====================================

exports.registrasi = async (data) => {
  if (!formatValid(data || {})) {
    throw new HttpError('Format Tidak Valid', 400);
  }

  const nama = data.nama.trim();
  const email = data.email.trim().toLowerCase();
  const username = data.username.trim();
  const password = data.password;

  const ada = await User.findOne({
    where: {
      [Op.or]: [
        { username },
        { email }
      ]
    }
  });

  if (ada) {
    throw new HttpError('User sudah terdaftar', 409);
  }

  try {
    const user = await User.create({
      nama,
      email,
      username,
      password: await bcrypt.hash(password, 10),
      role: 'pelanggan'
    });

    return {
      ID_user: user.ID_user,
      nama: user.nama,
      username: user.username,
      role: user.role
    };

  } catch (error) {
    if (error.name === 'SequelizeUniqueConstraintError') {
      throw new HttpError('User sudah terdaftar', 409);
    }

    console.error('Registrasi gagal:', error.message);

    throw new HttpError('Tidak Dapat Menyimpan Data', 500);
  }
};

// =====================================
// LOGIN
// =====================================

exports.login = async ({ username, password } = {}) => {
  if (
    typeof username !== 'string' ||
    !username.trim() ||
    typeof password !== 'string' ||
    !password
  ) {
    throw new HttpError('Username dan password wajib diisi', 400);
  }

  if (!process.env.JWT_SECRET) {
    throw new HttpError('Konfigurasi JWT_SECRET belum tersedia', 500);
  }

  const user = await User.findOne({
    where: {
      username: username.trim()
    }
  });

  if (
    !user ||
    !(await bcrypt.compare(password, user.password))
  ) {
    throw new HttpError('Username/Password Salah', 401);
  }

  if (!ALLOWED_ROLES.includes(user.role)) {
    throw new HttpError('Role pengguna tidak valid', 403);
  }

  const token = jwt.sign(
    {
      id: user.ID_user,
      role: user.role
    },
    process.env.JWT_SECRET,
    {
      expiresIn: '1d'
    }
  );

  return {
    token,
    user: {
      ID_user: user.ID_user,
      nama: user.nama,
      username: user.username,
      role: user.role
    }
  };
};

// =====================================
// LUPA PASSWORD - KIRIM OTP
// =====================================

exports.lupaPassword = async (email) => {
  if (
    typeof email !== 'string' ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  ) {
    throw new HttpError('Format email tidak valid', 400);
  }

  const user = await User.findOne({
    where: {
      email: email.trim().toLowerCase()
    }
  });

  if (!user) {
    throw new HttpError('Email tidak ditemukan', 404);
  }

  // Generate OTP 6 digit
  const otp = crypto
    .randomInt(0, 1000000)
    .toString()
    .padStart(6, '0');

  // Hash OTP sebelum disimpan
  const otpHash = crypto
    .createHash('sha256')
    .update(otp)
    .digest('hex');

  // Masa berlaku OTP 5 menit
  const resetExpire = new Date(
    Date.now() + 5 * 60 * 1000
  );

  await user.update({
    resetToken: otpHash,
    resetExpire
  });

  try {
    await kirimEmail({
      to: user.email,

      subject: 'Kode Reset Password - Priangan Jaya',

      text:
        `Halo ${user.nama},\n\n` +
        `Kode reset password Anda adalah: ${otp}\n\n` +
        `Kode berlaku selama 5 menit.\n` +
        `Jangan berikan kode ini kepada siapa pun.`,

      html: `
        <div style="
          font-family:Arial,sans-serif;
          max-width:500px;
          margin:auto;
          padding:25px;
          color:#1e293b;
        ">
          <h2>Reset Password</h2>

          <p>Halo ${user.nama},</p>

          <p>
            Gunakan kode berikut untuk mengatur ulang password akun Anda:
          </p>

          <div style="
            background:#eef2ff;
            padding:20px;
            text-align:center;
            border-radius:10px;
            margin:20px 0;
          ">
            <h1 style="
              color:#3158df;
              letter-spacing:8px;
              margin:0;
              font-size:32px;
            ">
              ${otp}
            </h1>
          </div>

          <p>
            Kode ini berlaku selama
            <strong>5 menit</strong>.
          </p>

          <p>
            Jangan berikan kode ini kepada siapa pun.
          </p>

          <p>
            Jika Anda tidak meminta reset password,
            abaikan email ini.
          </p>

          <p>
            Salam,<br>
            <strong>Toko Elektronik Priangan Jaya</strong>
          </p>
        </div>
      `
    });

  } catch (error) {
    // Hapus OTP jika email gagal dikirim
    await user.update({
      resetToken: null,
      resetExpire: null
    });

    console.error('Pengiriman OTP gagal:', error.message);

    throw new HttpError(
      'Gagal mengirim kode OTP. Silakan coba kembali.',
      500
    );
  }

  return {
    message: 'Kode reset password telah dikirim ke email.'
  };
};

// =====================================
// RESET PASSWORD - VERIFIKASI OTP
// =====================================

exports.resetPassword = async (token, passwordBaru) => {
  // Validasi OTP
  if (
    typeof token !== 'string' ||
    !/^\d{6}$/.test(token)
  ) {
    throw new HttpError(
      'Kode OTP harus terdiri dari 6 angka',
      400
    );
  }

  // Validasi password baru
  if (
    typeof passwordBaru !== 'string' ||
    passwordBaru.length < 6
  ) {
    throw new HttpError(
      'Password minimal 6 karakter',
      400
    );
  }

  // Hash OTP yang dimasukkan pengguna
  const otpHash = crypto
    .createHash('sha256')
    .update(token)
    .digest('hex');

  // Cari pengguna berdasarkan OTP yang belum kedaluwarsa
  const user = await User.findOne({
    where: {
      resetToken: otpHash,
      resetExpire: {
        [Op.gt]: new Date()
      }
    }
  });

  if (!user) {
    throw new HttpError(
      'Kode OTP salah atau sudah kedaluwarsa',
      400
    );
  }

  // Perbarui password
  await user.update({
    password: await bcrypt.hash(passwordBaru, 10),

    // OTP hanya bisa digunakan sekali
    resetToken: null,
    resetExpire: null
  });

  return {
    message: 'Password berhasil diubah'
  };
};
