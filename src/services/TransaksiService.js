
const {
    sequelize,
    Transaksi,
    DetailTransaksi,
    Produk,
    Pembayaran,
    Nota,
    User
} = require('../models');

const HttpError = require('../utils/HttpError');

const METODE_PEMBAYARAN = [
    'BCA',
    'BRI',
    'DANA',
    'OVO',
    'QRIS',
    'COD'
];

// Membuat transaksi / checkout online
// items: [{ produkId, jumlah }]
exports.buat = async ({
    karyawanId,
    pelangganId,
    items,
    nama_penerima,
    no_hp,
    alamat_pengiriman,
    metode_pembayaran
}) => {

    if (!karyawanId && !pelangganId) {
        throw new HttpError('Identitas pembuat transaksi tidak valid', 403);
    }

    // Checkout online hanya berlaku untuk pelanggan
    // yang membuat pesanan sendiri.
    const isOnlineCheckout = !karyawanId && Boolean(pelangganId);

    // Validasi data checkout pelanggan.
    if (isOnlineCheckout) {

        if (!nama_penerima || nama_penerima.trim().length < 3) {
            throw new HttpError('Nama penerima wajib diisi');
        }

        if (!no_hp || !/^[0-9+\-\s]{8,20}$/.test(no_hp.trim())) {
            throw new HttpError('Nomor HP tidak valid');
        }

        if (!alamat_pengiriman || alamat_pengiriman.trim().length < 10) {
            throw new HttpError('Alamat pengiriman wajib diisi dengan lengkap');
        }

        if (!METODE_PEMBAYARAN.includes(metode_pembayaran)) {
            throw new HttpError('Metode pembayaran tidak valid');
        }
    }

    // Validasi keranjang.
    if (!Array.isArray(items) || items.length === 0) {
        throw new HttpError('Keranjang belanja masih kosong');
    }

    // Menggabungkan produk yang sama.
    const groupedItems = new Map();

    for (const item of items) {

        const produkId = Number(item.produkId);
        const jumlah = Number(item.jumlah);

        if (!Number.isInteger(produkId) || produkId <= 0) {
            throw new HttpError('ID produk tidak valid');
        }

        if (!Number.isInteger(jumlah) || jumlah <= 0) {
            throw new HttpError('Jumlah produk harus lebih dari 0');
        }

        groupedItems.set(
            produkId,
            (groupedItems.get(produkId) || 0) + jumlah
        );
    }

    return sequelize.transaction(async (t) => {

        // Validasi pelanggan jika pelanggan dipilih.
        if (pelangganId) {

            const pelanggan = await User.findByPk(pelangganId, {
                transaction: t
            });

            if (!pelanggan || pelanggan.role !== 'pelanggan') {
                throw new HttpError('Pelanggan tidak ditemukan', 404);
            }
        }

        // Membuat transaksi baru.
        const trx = await Transaksi.create({
            status: 'pending',
            pelangganId: pelangganId || null,
            karyawanId: karyawanId || null,

            nama_penerima: isOnlineCheckout
                ? nama_penerima.trim()
                : null,

            no_hp: isOnlineCheckout
                ? no_hp.trim()
                : null,

            alamat_pengiriman: isOnlineCheckout
                ? alamat_pengiriman.trim()
                : null

        }, {
            transaction: t
        });

        let total = 0;

        // Memproses produk dan stok.
        for (const [produkId, jumlah] of groupedItems) {

            const produk = await Produk.findByPk(produkId, {
                transaction: t,
                lock: t.LOCK.UPDATE
            });

            if (!produk) {
                throw new HttpError(
                    `Produk ${produkId} tidak ditemukan`,
                    404
                );
            }

            if (Number(produk.stok) < jumlah) {
                throw new HttpError(
                    `Stok ${produk.nama_produk} tidak mencukupi`
                );
            }

            const subtotal = Number(produk.harga) * jumlah;

            await DetailTransaksi.create({
                transaksiId: trx.ID_transaksi,
                produkId: produk.ID_produk,
                jumlah,
                subtotal
            }, {
                transaction: t
            });

            // Mengurangi stok produk.
            await produk.update({
                stok: Number(produk.stok) - jumlah
            }, {
                transaction: t
            });

            total += subtotal;
        }

        // Menyimpan total transaksi.
        await trx.update({
            total_harga: total
        }, {
            transaction: t
        });

        // Menyimpan pilihan pembayaran checkout online.
        // Nominal 0 berarti belum ada pembayaran yang dikonfirmasi.
        if (isOnlineCheckout) {

            await Pembayaran.create({
                transaksiId: trx.ID_transaksi,
                metode_pembayaran,
                jumlah_bayar: 0
            }, {
                transaction: t
            });
        }

        return trx;
    });
};


// Menghitung total transaksi.
exports.hitungTotal = async (transaksiId, transaction) => {

    const total = await DetailTransaksi.sum('subtotal', {
        where: { transaksiId },
        transaction
    });

    return total || 0;
};


// Melihat detail transaksi.
exports.lihatStatus = async (id, user) => {

    const trx = await Transaksi.findByPk(id, {
        include: [
            {
                model: DetailTransaksi,
                as: 'detail',
                include: [Produk]
            },
            Pembayaran,
            Nota
        ]
    });

    if (!trx) {
        throw new HttpError('Transaksi tidak ditemukan', 404);
    }

    if (
        user.role === 'pelanggan' &&
        Number(trx.pelangganId) !== Number(user.id)
    ) {
        throw new HttpError('Bukan transaksi Anda', 403);
    }

    return trx;
};


// Daftar transaksi.
exports.daftar = (user) => {

    return Transaksi.findAll({
        where: user.role === 'pelanggan'
            ? { pelangganId: user.id }
            : {},

        include: [
            {
                model: User,
                as: 'pelanggan',
                attributes: ['ID_user', 'nama']
            },
            {
                model: DetailTransaksi,
                as: 'detail',
                include: [Produk]
            },
            Pembayaran
        ],

        order: [['ID_transaksi', 'DESC']]
    });
};
