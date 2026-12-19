
const S = require('../services/ProdukService');

exports.semua = async (req, res) => {
    res.json(await S.semua());
};

exports.detail = async (req, res) => {
    res.json(await S.detail(req.params.id));
};

// Tambah produk
exports.tambah = async (req, res) => {
    const data = {
        ...req.body
    };

    if (req.file) {
        data.gambar = `/uploads/${req.file.filename}`;
    }

    if (data.harga !== undefined) {
        data.harga = Number(data.harga);
    }

    if (data.stok !== undefined) {
        data.stok = Number(data.stok);
    }

    res.status(201).json(await S.tambah(data));
};

// Edit produk
exports.ubah = async (req, res) => {
    const data = {
        ...req.body
    };

    if (req.file) {
        data.gambar = `/uploads/${req.file.filename}`;
    }

    if (data.harga !== undefined) {
        data.harga = Number(data.harga);
    }

    if (data.stok !== undefined) {
        data.stok = Number(data.stok);
    }

    res.json(await S.ubah(req.params.id, data));
};

exports.hapus = async (req, res) => {
    await S.hapus(req.params.id);
    res.json({ message: 'Produk dihapus' });
};

exports.ubahStok = async (req, res) => {
    const stok = Number(req.body.stok);
    res.json(await S.ubahStok(req.params.id, stok));
};
