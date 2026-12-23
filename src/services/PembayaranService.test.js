
jest.mock('../models', () => ({
    sequelize: {
        transaction: jest.fn()
    },
    Transaksi: {
        findByPk: jest.fn()
    },
    Pembayaran: {
        findOne: jest.fn(),
        create: jest.fn()
    }
}));

const {
    sequelize,
    Transaksi,
    Pembayaran
} = require('../models');

const PembayaranService = require('./PembayaranService');

describe('Pengujian PembayaranService', () => {

    let transaksi;
    let pembayaran;
    let transactionMock;

    const karyawan = {
        ID_user: 3,
        role: 'karyawan'
    };

    const dataPembayaran = {
        transaksiId: 100,
        metode_pembayaran: 'BCA',
        jumlah_bayar: 5000000,
        user: karyawan
    };

    beforeEach(() => {
        jest.clearAllMocks();

        transactionMock = {
            LOCK: {
                UPDATE: 'UPDATE_LOCK'
            }
        };

        transaksi = {
            ID_transaksi: 100,
            total_harga: 5000000,
            status: 'pending',
            update: jest.fn().mockResolvedValue(true)
        };

        pembayaran = {
            transaksiId: 100,
            metode_pembayaran: 'BCA',
            jumlah_bayar: 0,
            update: jest.fn().mockResolvedValue(true)
        };

        sequelize.transaction.mockImplementation(
            async (callback) => callback(transactionMock)
        );

        Transaksi.findByPk.mockResolvedValue(transaksi);

        Pembayaran.findOne.mockResolvedValue(pembayaran);

        Pembayaran.create.mockResolvedValue(pembayaran);
    });

    // =====================================
    // 1. PENGUJIAN PROSES PEMBAYARAN
    // =====================================

    describe('proses()', () => {

        test('Positive: pembayaran online berhasil dikonfirmasi', async () => {
            const hasil = await PembayaranService.proses(
                dataPembayaran
            );

            expect(hasil.status).toBe('lunas');

            expect(hasil.pesan).toBe(
                'Pembayaran berhasil dikonfirmasi.'
            );

            expect(hasil.kembalian).toBe(0);

            expect(pembayaran.update).toHaveBeenCalledWith({
                jumlah_bayar: 5000000
            }, {
                transaction: transactionMock
            });

            expect(transaksi.update).toHaveBeenCalledWith({
                status: 'lunas'
            }, {
                transaction: transactionMock
            });
        });

        test('Positive: pembayaran dengan kembalian berhasil', async () => {
            const hasil = await PembayaranService.proses({
                ...dataPembayaran,
                jumlah_bayar: 6000000
            });

            expect(hasil.status).toBe('lunas');
            expect(hasil.kembalian).toBe(1000000);
        });

        test('Positive: pembayaran menggunakan QRIS online', async () => {
            pembayaran.metode_pembayaran = 'QRIS';

            const hasil = await PembayaranService.proses({
                ...dataPembayaran,
                metode_pembayaran: 'QRIS'
            });

            expect(hasil.status).toBe('lunas');
        });

        test('Positive: pembayaran menggunakan DANA', async () => {
            pembayaran.metode_pembayaran = 'DANA';

            const hasil = await PembayaranService.proses({
                ...dataPembayaran,
                metode_pembayaran: 'DANA'
            });

            expect(hasil.status).toBe('lunas');
        });

        test('Positive: pembayaran menggunakan BRI', async () => {
            pembayaran.metode_pembayaran = 'BRI';

            const hasil = await PembayaranService.proses({
                ...dataPembayaran,
                metode_pembayaran: 'BRI'
            });

            expect(hasil.status).toBe('lunas');
        });

        test('Positive: pembayaran menggunakan OVO', async () => {
            pembayaran.metode_pembayaran = 'OVO';

            const hasil = await PembayaranService.proses({
                ...dataPembayaran,
                metode_pembayaran: 'OVO'
            });

            expect(hasil.status).toBe('lunas');
        });

        // =====================================
        // PEMBAYARAN KASIR
        // =====================================

        test('Positive: pembayaran kasir menggunakan Tunai', async () => {
            Pembayaran.findOne.mockResolvedValue(null);

            const hasil = await PembayaranService.proses({
                transaksiId: 100,
                metode_pembayaran: 'Tunai',
                jumlah_bayar: 5000000,
                user: karyawan
            });

            expect(hasil.status).toBe('lunas');

            expect(Pembayaran.create).toHaveBeenCalledWith({
                transaksiId: 100,
                metode_pembayaran: 'Tunai',
                jumlah_bayar: 0
            }, {
                transaction: transactionMock
            });
        });

        test('Positive: pembayaran kasir menggunakan Transfer Bank', async () => {
            Pembayaran.findOne.mockResolvedValue(null);

            const hasil = await PembayaranService.proses({
                transaksiId: 100,
                metode_pembayaran: 'Transfer Bank',
                jumlah_bayar: 5000000,
                user: karyawan
            });

            expect(hasil.status).toBe('lunas');
        });

        test('Positive: pembayaran kasir menggunakan Debit', async () => {
            Pembayaran.findOne.mockResolvedValue(null);

            const hasil = await PembayaranService.proses({
                transaksiId: 100,
                metode_pembayaran: 'Debit',
                jumlah_bayar: 5000000,
                user: karyawan
            });

            expect(hasil.status).toBe('lunas');
        });

        test('Positive: pembayaran kasir menggunakan QRIS', async () => {
            Pembayaran.findOne.mockResolvedValue(null);

            const hasil = await PembayaranService.proses({
                transaksiId: 100,
                metode_pembayaran: 'QRIS',
                jumlah_bayar: 5000000,
                user: karyawan
            });

            expect(hasil.status).toBe('lunas');
        });

        // =====================================
        // PEMBAYARAN COD
        // =====================================

        test('Edge case: COD belum dibayar tetap pending', async () => {
            pembayaran.metode_pembayaran = 'COD';

            const hasil = await PembayaranService.proses({
                ...dataPembayaran,
                metode_pembayaran: 'COD',
                jumlah_bayar: 0
            });

            expect(hasil.status).toBe('pending');

            expect(hasil.kembalian).toBe(0);

            expect(hasil.pesan).toBe(
                'Pesanan COD masih menunggu pembayaran saat barang diterima.'
            );

            expect(pembayaran.update).not.toHaveBeenCalled();

            expect(transaksi.update).not.toHaveBeenCalled();
        });

        test('Positive: pembayaran COD berhasil setelah diterima', async () => {
            pembayaran.metode_pembayaran = 'COD';

            const hasil = await PembayaranService.proses({
                ...dataPembayaran,
                metode_pembayaran: 'COD',
                jumlah_bayar: 5000000
            });

            expect(hasil.status).toBe('lunas');

            expect(pembayaran.update).toHaveBeenCalled();
        });

        test('Edge case: COD dibayar lebih dan menghasilkan kembalian', async () => {
            pembayaran.metode_pembayaran = 'COD';

            const hasil = await PembayaranService.proses({
                ...dataPembayaran,
                metode_pembayaran: 'COD',
                jumlah_bayar: 6000000
            });

            expect(hasil.status).toBe('lunas');
            expect(hasil.kembalian).toBe(1000000);
        });

        // =====================================
        // VALIDASI INPUT
        // =====================================

        test('Negative: transaksiId tidak diisi', async () => {
            await expect(
                PembayaranService.proses({
                    ...dataPembayaran,
                    transaksiId: null
                })
            ).rejects.toThrow('transaksiId wajib diisi');
        });

        test('Negative: user tidak tersedia', async () => {
            await expect(
                PembayaranService.proses({
                    ...dataPembayaran,
                    user: null
                })
            ).rejects.toThrow(
                'Hanya karyawan yang dapat mengonfirmasi pembayaran'
            );
        });

        test('Negative: user bukan karyawan', async () => {
            await expect(
                PembayaranService.proses({
                    ...dataPembayaran,
                    user: {
                        role: 'pelanggan'
                    }
                })
            ).rejects.toThrow(
                'Hanya karyawan yang dapat mengonfirmasi pembayaran'
            );
        });

        test('Negative: metode pembayaran tidak valid', async () => {
            await expect(
                PembayaranService.proses({
                    ...dataPembayaran,
                    metode_pembayaran: 'PAYPAL'
                })
            ).rejects.toThrow(
                'Metode pembayaran tidak valid'
            );
        });

        test('Negative: jumlah bayar berupa teks', async () => {
            await expect(
                PembayaranService.proses({
                    ...dataPembayaran,
                    jumlah_bayar: '5000000'
                })
            ).rejects.toThrow(
                'Jumlah bayar tidak valid'
            );
        });

        test('Negative: jumlah bayar bernilai negatif', async () => {
            await expect(
                PembayaranService.proses({
                    ...dataPembayaran,
                    jumlah_bayar: -1000
                })
            ).rejects.toThrow(
                'Jumlah bayar tidak valid'
            );
        });

        test('Negative: jumlah bayar berupa Infinity', async () => {
            await expect(
                PembayaranService.proses({
                    ...dataPembayaran,
                    jumlah_bayar: Infinity
                })
            ).rejects.toThrow(
                'Jumlah bayar tidak valid'
            );
        });

        test('Negative: jumlah bayar berupa NaN', async () => {
            await expect(
                PembayaranService.proses({
                    ...dataPembayaran,
                    jumlah_bayar: NaN
                })
            ).rejects.toThrow(
                'Jumlah bayar tidak valid'
            );
        });

        // =====================================
        // VALIDASI TRANSAKSI
        // =====================================

        test('Negative: transaksi tidak ditemukan', async () => {
            Transaksi.findByPk.mockResolvedValue(null);

            await expect(
                PembayaranService.proses(dataPembayaran)
            ).rejects.toThrow(
                'Transaksi tidak ditemukan'
            );
        });

        test('Negative: transaksi sudah diproses', async () => {
            transaksi.status = 'lunas';

            await expect(
                PembayaranService.proses(dataPembayaran)
            ).rejects.toThrow(
                'Transaksi sudah diproses'
            );
        });

        test('Negative: metode pembayaran tidak sesuai pesanan', async () => {
            pembayaran.metode_pembayaran = 'BCA';

            await expect(
                PembayaranService.proses({
                    ...dataPembayaran,
                    metode_pembayaran: 'BRI'
                })
            ).rejects.toThrow(
                'Metode pembayaran tidak sesuai pesanan'
            );
        });

        test('Negative: data pembayaran online tidak ditemukan', async () => {
            Pembayaran.findOne.mockResolvedValue(null);

            await expect(
                PembayaranService.proses({
                    ...dataPembayaran,
                    metode_pembayaran: 'BCA'
                })
            ).rejects.toThrow(
                'Data pembayaran online tidak ditemukan'
            );
        });

        test('Negative: jumlah pembayaran kurang dari total transaksi', async () => {
            await expect(
                PembayaranService.proses({
                    ...dataPembayaran,
                    jumlah_bayar: 4000000
                })
            ).rejects.toThrow(
                'Jumlah bayar kurang'
            );
        });

        test('Edge case: pembayaran tepat sama dengan total transaksi', async () => {
            const hasil = await PembayaranService.proses({
                ...dataPembayaran,
                jumlah_bayar: 5000000
            });

            expect(hasil.status).toBe('lunas');
            expect(hasil.kembalian).toBe(0);
        });

        test('Edge case: jumlah bayar nol untuk metode non-COD ditolak', async () => {
            await expect(
                PembayaranService.proses({
                    ...dataPembayaran,
                    jumlah_bayar: 0
                })
            ).rejects.toThrow(
                'Jumlah bayar kurang'
            );
        });

    });

});
