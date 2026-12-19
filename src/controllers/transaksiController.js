
const S = require('../services/TransaksiService');

exports.buat = async (req, res) => {

    const {
        pelangganId,
        items,
        nama_penerima,
        no_hp,
        alamat_pengiriman,
        metode_pembayaran
    } = req.body || {};

    let data;

    if (req.user.role === 'pelanggan') {

        // ID pelanggan diambil dari token JWT.
        // Tidak menggunakan ID dari browser.
        data = {
            pelangganId: req.user.id,
            items,
            nama_penerima,
            no_hp,
            alamat_pengiriman,
            metode_pembayaran
        };

    } else {

        data = {
            karyawanId: req.user.id,
            pelangganId: pelangganId ? Number(pelangganId) : null,
            items
        };

    }

    const transaksi = await S.buat(data);

    res.status(201).json(transaksi);
};


// Melihat detail dan status transaksi.
exports.lihatStatus = async (req, res) => {
    res.json(await S.lihatStatus(req.params.id, req.user));
};


// Melihat daftar transaksi.
exports.daftar = async (req, res) => {
    res.json(await S.daftar(req.user));
};
