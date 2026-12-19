
const {
    sequelize,
    Transaksi,
    Pembayaran
} = require('../models');

const HttpError = require('../utils/HttpError');

const METODE_ONLINE = [
    'BCA',
    'BRI',
    'DANA',
    'OVO',
    'COD'
];

const METODE_KASIR = [
    'Tunai',
    'Transfer Bank',
    'QRIS',
    'Debit'
];

exports.proses = async ({
    transaksiId,
    metode_pembayaran,
    jumlah_bayar,
    user
}) => {

    if (!transaksiId) {
        throw new HttpError('transaksiId wajib diisi');
    }

    if (!user || user.role !== 'karyawan') {
        throw new HttpError('Hanya karyawan yang dapat mengonfirmasi pembayaran', 403);
    }

    if (
        !METODE_ONLINE.includes(metode_pembayaran) &&
        !METODE_KASIR.includes(metode_pembayaran)
    ) {
        throw new HttpError('Metode pembayaran tidak valid');
    }

    if (
        typeof jumlah_bayar !== 'number' ||
        !Number.isFinite(jumlah_bayar) ||
        jumlah_bayar < 0
    ) {
        throw new HttpError('Jumlah bayar tidak valid');
    }

    return sequelize.transaction(async (t) => {

        const trx = await Transaksi.findByPk(transaksiId, {
            transaction: t,
            lock: t.LOCK.UPDATE
        });

        if (!trx) {
            throw new HttpError('Transaksi tidak ditemukan', 404);
        }

        if (trx.status !== 'pending') {
            throw new HttpError('Transaksi sudah diproses');
        }

        let pembayaran = await Pembayaran.findOne({
            where: { transaksiId },
            transaction: t,
            lock: t.LOCK.UPDATE
        });

        // Jika pembayaran sudah dibuat saat checkout online,
        // metode harus sesuai dengan pilihan pelanggan.
        if (pembayaran) {

            if (pembayaran.metode_pembayaran !== metode_pembayaran) {
                throw new HttpError('Metode pembayaran tidak sesuai pesanan');
            }

        } else {

            // Transaksi kasir dapat membuat data pembayaran baru.
            if (METODE_ONLINE.includes(metode_pembayaran)) {
                throw new HttpError('Data pembayaran online tidak ditemukan', 404);
            }

            pembayaran = await Pembayaran.create({
                transaksiId,
                metode_pembayaran,
                jumlah_bayar: 0
            }, {
                transaction: t
            });
        }

        const total = Number(trx.total_harga);

        // COD hanya dikonfirmasi setelah pembayaran diterima karyawan.
        if (
            metode_pembayaran === 'COD' &&
            jumlah_bayar === 0
        ) {
            return {
                pembayaran,
                status: 'pending',
                pesan: 'Pesanan COD masih menunggu pembayaran saat barang diterima.',
                kembalian: 0
            };
        }

        // Validasi jumlah pembayaran.
        if (jumlah_bayar < total) {
            throw new HttpError('Jumlah bayar kurang');
        }

        // Simpan pembayaran yang sudah diterima.
        await pembayaran.update({
            jumlah_bayar
        }, {
            transaction: t
        });

        // Ubah status transaksi setelah pembayaran dikonfirmasi.
        await trx.update({
            status: 'lunas'
        }, {
            transaction: t
        });

        return {
            pembayaran,
            status: 'lunas',
            pesan: 'Pembayaran berhasil dikonfirmasi.',
            kembalian: jumlah_bayar - total
        };
    });
};
