
const r = require('express').Router();
const c = require('../controllers/garansiController');
const auth = require('../middlewares/auth');
const allow = require('../middlewares/role');
const uploadGaransi = require('../middlewares/uploadGaransi');

r.use(auth);

// Daftar pengajuan garansi
r.get('/', allow('pelanggan', 'karyawan', 'owner'), c.daftar);

// Pengajuan garansi pelanggan
r.post(
  '/',
  allow('pelanggan'),
  uploadGaransi.single('bukti_kerusakan'),
  c.ajukan
);

// Melihat foto bukti kerusakan
r.get(
  '/:id/bukti',
  allow('pelanggan', 'karyawan', 'owner'),
  c.bukti
);

// Keputusan pengajuan oleh karyawan
r.patch(
  '/:id/klaim',
  allow('karyawan'),
  c.klaim
);

module.exports = r;
