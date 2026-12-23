
jest.mock('../models', () => ({
    Laporan: {
        create: jest.fn(),
        findAll: jest.fn(),
        findByPk: jest.fn()
    },
    Transaksi: {
        findAll: jest.fn()
    },
    Produk: {
        findAll: jest.fn()
    }
}));

const { Op } = require('sequelize');

const {
    Laporan,
    Transaksi,
    Produk
} = require('../models');

const LaporanService = require('./LaporanService');

describe('Pengujian LaporanService', () => {

    let laporan;

    beforeEach(() => {
        jest.clearAllMocks();

        laporan = {
            ID_laporan: 1,
            ownerId: 1,
            jenis_laporan: 'penjualan',
            periode: '2026-05'
        };

        Laporan.create.mockResolvedValue(laporan);
        Laporan.findAll.mockResolvedValue([laporan]);
        Laporan.findByPk.mockResolvedValue(laporan);

        Transaksi.findAll.mockResolvedValue([]);
        Produk.findAll.mockResolvedValue([]);
    });

    // =====================================
    // 1. PENGUJIAN TAMBAH LAPORAN
    // =====================================

    describe('tambah()', () => {

        test('Positive: berhasil membuat laporan penjualan', async () => {
            const hasil = await LaporanService.tambah(1, {
                jenis_laporan: 'penjualan',
                periode: '2026-05'
            });

            expect(hasil).toBe(laporan);

            expect(Laporan.create).toHaveBeenCalledWith({
                ownerId: 1,
                jenis_laporan: 'penjualan',
                periode: '2026-05'
            });
        });

        test('Positive: berhasil membuat laporan produk', async () => {
            await LaporanService.tambah(1, {
                jenis_laporan: 'produk',
                periode: '2026-12'
            });

            expect(Laporan.create).toHaveBeenCalledWith({
                ownerId: 1,
                jenis_laporan: 'produk',
                periode: '2026-12'
            });
        });

        test('Negative: format periode tidak valid', async () => {
            await expect(
                LaporanService.tambah(1, {
                    jenis_laporan: 'penjualan',
                    periode: '2026/05'
                })
            ).rejects.toThrow('Format periode: YYYY-MM');

            expect(Laporan.create).not.toHaveBeenCalled();
        });

        test('Negative: periode tidak diisi', async () => {
            await expect(
                LaporanService.tambah(1, {
                    jenis_laporan: 'penjualan',
                    periode: ''
                })
            ).rejects.toThrow('Format periode: YYYY-MM');
        });

        test('Negative: periode hanya berisi tahun', async () => {
            await expect(
                LaporanService.tambah(1, {
                    jenis_laporan: 'penjualan',
                    periode: '2026'
                })
            ).rejects.toThrow('Format periode: YYYY-MM');
        });

        test('Negative: periode menggunakan format teks', async () => {
            await expect(
                LaporanService.tambah(1, {
                    jenis_laporan: 'penjualan',
                    periode: 'Mei-2026'
                })
            ).rejects.toThrow('Format periode: YYYY-MM');
        });

        test('Edge case: periode Januari', async () => {
            await LaporanService.tambah(1, {
                jenis_laporan: 'penjualan',
                periode: '2026-01'
            });

            expect(Laporan.create).toHaveBeenCalledWith({
                ownerId: 1,
                jenis_laporan: 'penjualan',
                periode: '2026-01'
            });
        });

        test('Edge case: periode Desember', async () => {
            await LaporanService.tambah(1, {
                jenis_laporan: 'penjualan',
                periode: '2026-12'
            });

            expect(Laporan.create).toHaveBeenCalledWith({
                ownerId: 1,
                jenis_laporan: 'penjualan',
                periode: '2026-12'
            });
        });

    });

    // =====================================
    // 2. PENGUJIAN SEMUA LAPORAN
    // =====================================

    describe('semua()', () => {

        test('Positive: berhasil mengambil laporan berdasarkan owner', async () => {
            const hasil = await LaporanService.semua(1);

            expect(hasil).toEqual([laporan]);

            expect(Laporan.findAll).toHaveBeenCalledWith({
                where: {
                    ownerId: 1
                }
            });
        });

        test('Edge case: owner tidak memiliki laporan', async () => {
            Laporan.findAll.mockResolvedValue([]);

            const hasil = await LaporanService.semua(1);

            expect(hasil).toEqual([]);
        });

        test('Edge case: owner memiliki beberapa laporan', async () => {
            const data = [
                laporan,
                {
                    ID_laporan: 2,
                    ownerId: 1,
                    jenis_laporan: 'produk',
                    periode: '2026-06'
                }
            ];

            Laporan.findAll.mockResolvedValue(data);

            const hasil = await LaporanService.semua(1);

            expect(hasil).toHaveLength(2);
            expect(hasil).toEqual(data);
        });

        test('Edge case: ID owner berupa string', async () => {
            await LaporanService.semua('1');

            expect(Laporan.findAll).toHaveBeenCalledWith({
                where: {
                    ownerId: '1'
                }
            });
        });

    });

    // =====================================
    // 3. PENGUJIAN EXPORT CSV
    // =====================================

    describe('exportCsv()', () => {

        test('Positive: berhasil export laporan penjualan', async () => {
            const tanggal = new Date('2026-05-10T00:00:00.000Z');

            const dataTransaksi = [
                {
                    ID_transaksi: 100,
                    tanggal,
                    total_harga: 500000,
                    status: 'lunas'
                }
            ];

            Transaksi.findAll.mockResolvedValue(dataTransaksi);

            const hasil = await LaporanService.exportCsv(1);

            expect(hasil.filename).toBe(
                'laporan-penjualan-2026-05.csv'
            );

            expect(hasil.csv).toBe(
                'ID,Tanggal,Total,Status\n' +
                '100,2026-05-10T00:00:00.000Z,500000,lunas'
            );

            expect(Transaksi.findAll).toHaveBeenCalledWith({
                where: {
                    status: 'lunas',
                    tanggal: {
                        [Op.gte]: new Date('2026-05-01'),
                        [Op.lt]: new Date('2026-06-01')
                    }
                }
            });
        });

        test('Positive: berhasil export laporan produk', async () => {
            laporan.jenis_laporan = 'produk';

            const dataProduk = [
                {
                    ID_produk: 10,
                    nama_produk: 'Laptop',
                    kategori: 'Elektronik',
                    harga: 5000000,
                    stok: 10
                }
            ];

            Produk.findAll.mockResolvedValue(dataProduk);

            const hasil = await LaporanService.exportCsv(1);

            expect(hasil.filename).toBe(
                'laporan-produk-2026-05.csv'
            );

            expect(hasil.csv).toBe(
                'ID,Nama,Kategori,Harga,Stok\n' +
                '10,"Laptop",Elektronik,5000000,10'
            );

            expect(Produk.findAll).toHaveBeenCalledTimes(1);
        });

        test('Negative: laporan tidak ditemukan', async () => {
            Laporan.findByPk.mockResolvedValue(null);

            await expect(
                LaporanService.exportCsv(999)
            ).rejects.toThrow('Laporan tidak ditemukan');

            expect(Transaksi.findAll).not.toHaveBeenCalled();
            expect(Produk.findAll).not.toHaveBeenCalled();
        });

        test('Edge case: laporan penjualan tidak memiliki transaksi', async () => {
            Transaksi.findAll.mockResolvedValue([]);

            const hasil = await LaporanService.exportCsv(1);

            expect(hasil.csv).toBe(
                'ID,Tanggal,Total,Status'
            );

            expect(hasil.filename).toBe(
                'laporan-penjualan-2026-05.csv'
            );
        });

        test('Edge case: laporan produk tidak memiliki data produk', async () => {
            laporan.jenis_laporan = 'produk';

            Produk.findAll.mockResolvedValue([]);

            const hasil = await LaporanService.exportCsv(1);

            expect(hasil.csv).toBe(
                'ID,Nama,Kategori,Harga,Stok'
            );
        });

        test('Edge case: laporan penjualan memiliki banyak transaksi', async () => {
            const dataTransaksi = [
                {
                    ID_transaksi: 1,
                    tanggal: new Date('2026-05-01T00:00:00.000Z'),
                    total_harga: 100000,
                    status: 'lunas'
                },
                {
                    ID_transaksi: 2,
                    tanggal: new Date('2026-05-15T00:00:00.000Z'),
                    total_harga: 200000,
                    status: 'lunas'
                }
            ];

            Transaksi.findAll.mockResolvedValue(dataTransaksi);

            const hasil = await LaporanService.exportCsv(1);

            const baris = hasil.csv.split('\n');

            expect(baris).toHaveLength(3);
            expect(baris[1]).toContain('100000');
            expect(baris[2]).toContain('200000');
        });

        test('Edge case: laporan produk memiliki banyak produk', async () => {
            laporan.jenis_laporan = 'produk';

            Produk.findAll.mockResolvedValue([
                {
                    ID_produk: 1,
                    nama_produk: 'Laptop',
                    kategori: 'Elektronik',
                    harga: 5000000,
                    stok: 10
                },
                {
                    ID_produk: 2,
                    nama_produk: 'Mouse',
                    kategori: 'Aksesoris',
                    harga: 100000,
                    stok: 20
                }
            ]);

            const hasil = await LaporanService.exportCsv(1);

            expect(hasil.csv.split('\n')).toHaveLength(3);
            expect(hasil.csv).toContain('"Laptop"');
            expect(hasil.csv).toContain('"Mouse"');
        });

    });

});
