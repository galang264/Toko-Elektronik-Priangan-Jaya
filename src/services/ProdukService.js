
const { Produk } = require('../models');
const HttpError = require('../utils/HttpError');

const cari = async (id) => {
    const p = await Produk.findByPk(id);

    if (!p) {
        throw new HttpError('Produk tidak ditemukan', 404);
    }

    return p;
};

const cekProduk = (d, wajib) => {
    if (wajib || d.nama_produk !== undefined) {
        if (
            typeof d.nama_produk !== 'string' ||
            !d.nama_produk.trim()
        ) {
            throw new HttpError('nama_produk wajib diisi');
        }
    }

    if (wajib || d.harga !== undefined) {
        if (
            typeof d.harga !== 'number' ||
            !Number.isFinite(d.harga) ||
            d.harga < 0
        ) {
            throw new HttpError('harga harus angka >= 0');
        }
    }

    if (
        d.stok !== undefined &&
        (!Number.isInteger(d.stok) || d.stok < 0)
    ) {
        throw new HttpError('stok harus bilangan bulat >= 0');
    }

    if (
        d.deskripsi !== undefined &&
        typeof d.deskripsi !== 'string'
    ) {
        throw new HttpError('deskripsi harus berupa teks');
    }

    if (
        d.gambar !== undefined &&
        typeof d.gambar !== 'string'
    ) {
        throw new HttpError('gambar tidak valid');
    }
};

const ambilDataProduk = (data) => {
    const fields = [
        'nama_produk',
        'kategori',
        'harga',
        'stok',
        'deskripsi',
        'gambar'
    ];

    const hasil = {};

    for (const field of fields) {
        if (data[field] !== undefined) {
            hasil[field] = data[field];
        }
    }

    return hasil;
};

exports.semua = () => {
    return Produk.findAll({
        order: [['ID_produk', 'ASC']]
    });
};

exports.detail = cari;

exports.tambah = (data) => {
    const produk = ambilDataProduk(data);

    cekProduk(produk, true);

    return Produk.create(produk);
};

exports.ubah = async (id, data) => {
    const produk = ambilDataProduk(data);

    cekProduk(produk, false);

    return (await cari(id)).update(produk);
};

exports.hapus = async (id) => {
    return (await cari(id)).destroy();
};

exports.ubahStok = async (id, stok) => {
    if (!Number.isInteger(stok)) {
        throw new HttpError('stok harus bilangan bulat');
    }

    if (stok < 0) {
        throw new HttpError('Stok tidak boleh negatif');
    }

    return (await cari(id)).update({ stok });
};
