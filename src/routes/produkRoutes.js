
const r = require('express').Router();

const c = require('../controllers/produkController');
const auth = require('../middlewares/auth');
const allow = require('../middlewares/role');
const uploadProduk = require('../middlewares/uploadProduk');

r.use(auth);

r.get('/', c.semua);
r.get('/:id', c.detail);

// Tambah produk dengan gambar
r.post(
    '/',
    allow('owner', 'karyawan'),
    uploadProduk.single('gambar'),
    c.tambah
);

// Edit produk dengan gambar baru (opsional)
r.put(
    '/:id',
    allow('owner', 'karyawan'),
    uploadProduk.single('gambar'),
    c.ubah
);

r.delete('/:id', allow('owner', 'karyawan'), c.hapus);

r.patch('/:id/stok', allow('karyawan'), c.ubahStok);

module.exports = r;
