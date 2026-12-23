
jest.mock('../models', () => ({
    sequelize: {
        transaction: jest.fn()
    },
    Pengadaan: {
        create: jest.fn(),
        findAll: jest.fn()
    },
    DetailPengadaan: {
        create: jest.fn()
    },
    Produk: {
        findByPk: jest.fn()
    },
    Supplier: {
        findByPk: jest.fn()
    }
}));

const {
    sequelize,
    Pengadaan,
    DetailPengadaan,
    Produk,
    Supplier
} = require('../models');

const PengadaanService = require('./PengadaanService');

describe('Pengujian PengadaanService', () => {

    let transactionMock;
    let pengadaan;
    let produk;

    const dataPengadaan = {
        supplierId: 1,
        items: [
            {
                produkId: 10,
                jumlah: 5,
                harga_satuan: 100000
            }
        ]
    };

    beforeEach(() => {
        jest.clearAllMocks();

        transactionMock = {
            LOCK: {
                UPDATE: 'UPDATE_LOCK'
            }
        };

        pengadaan = {
            ID_pengadaan: 1,
            supplierId: 1,
            total_harga: 0,
            update: jest.fn().mockResolvedValue(true)
        };

        produk = {
            ID_produk: 10,
            nama_produk: 'Laptop',
            stok: 10,
            update: jest.fn().mockResolvedValue(true)
        };

        sequelize.transaction.mockImplementation(
            async (callback) => callback(transactionMock)
        );

        Supplier.findByPk.mockResolvedValue({
            ID_supplier: 1,
            nama_supplier: 'Supplier Test'
        });

        Pengadaan.create.mockResolvedValue(pengadaan);

        Produk.findByPk.mockResolvedValue(produk);

        DetailPengadaan.create.mockResolvedValue({
            ID_detail: 1
        });

        Pengadaan.findAll.mockResolvedValue([pengadaan]);
    });

    // =====================================
    // 1. PENGUJIAN BUAT PENGADAAN
    // =====================================

    describe('buat()', () => {

        test('Positive: berhasil membuat pengadaan', async () => {
            const hasil = await PengadaanService.buat(dataPengadaan);

            expect(hasil).toBe(pengadaan);

            expect(Supplier.findByPk).toHaveBeenCalledWith(1);

            expect(Pengadaan.create).toHaveBeenCalledWith(
                { supplierId: 1 },
                { transaction: transactionMock }
            );

            expect(DetailPengadaan.create).toHaveBeenCalledWith({
                pengadaanId: 1,
                produkId: 10,
                jumlah: 5,
                harga_satuan: 100000
            }, {
                transaction: transactionMock
            });

            expect(produk.update).toHaveBeenCalledWith({
                stok: 15
            }, {
                transaction: transactionMock
            });

            expect(pengadaan.update).toHaveBeenCalledWith({
                total_harga: 500000
            }, {
                transaction: transactionMock
            });
        });

        test('Negative: item pengadaan tidak tersedia', async () => {
            await expect(
                PengadaanService.buat({
                    supplierId: 1,
                    items: []
                })
            ).rejects.toThrow('Item pengadaan kosong');

            expect(Supplier.findByPk).not.toHaveBeenCalled();
        });

        test('Negative: items bukan array', async () => {
            await expect(
                PengadaanService.buat({
                    supplierId: 1,
                    items: null
                })
            ).rejects.toThrow('Item pengadaan kosong');
        });

        test('Negative: supplier tidak ditemukan', async () => {
            Supplier.findByPk.mockResolvedValue(null);

            await expect(
                PengadaanService.buat(dataPengadaan)
            ).rejects.toThrow('Supplier tidak ditemukan');

            expect(Pengadaan.create).not.toHaveBeenCalled();
        });

        test('Negative: produk tidak ditemukan', async () => {
            Produk.findByPk.mockResolvedValue(null);

            await expect(
                PengadaanService.buat(dataPengadaan)
            ).rejects.toThrow('Produk 10 tidak ditemukan');

            expect(DetailPengadaan.create).not.toHaveBeenCalled();
        });

        test('Positive: berhasil membuat pengadaan dengan beberapa produk', async () => {
            const produkKedua = {
                ID_produk: 20,
                nama_produk: 'Mouse',
                stok: 20,
                update: jest.fn().mockResolvedValue(true)
            };

            Produk.findByPk
                .mockResolvedValueOnce(produk)
                .mockResolvedValueOnce(produkKedua);

            const data = {
                supplierId: 1,
                items: [
                    {
                        produkId: 10,
                        jumlah: 5,
                        harga_satuan: 100000
                    },
                    {
                        produkId: 20,
                        jumlah: 2,
                        harga_satuan: 50000
                    }
                ]
            };

            const hasil = await PengadaanService.buat(data);

            expect(hasil).toBe(pengadaan);

            expect(Produk.findByPk).toHaveBeenCalledTimes(2);

            expect(DetailPengadaan.create).toHaveBeenCalledTimes(2);

            expect(produk.update).toHaveBeenCalledWith({
                stok: 15
            }, {
                transaction: transactionMock
            });

            expect(produkKedua.update).toHaveBeenCalledWith({
                stok: 22
            }, {
                transaction: transactionMock
            });

            expect(pengadaan.update).toHaveBeenCalledWith({
                total_harga: 600000
            }, {
                transaction: transactionMock
            });
        });

        test('Edge case: jumlah pengadaan satu unit', async () => {
            await PengadaanService.buat({
                supplierId: 1,
                items: [
                    {
                        produkId: 10,
                        jumlah: 1,
                        harga_satuan: 100000
                    }
                ]
            });

            expect(produk.update).toHaveBeenCalledWith({
                stok: 11
            }, {
                transaction: transactionMock
            });

            expect(pengadaan.update).toHaveBeenCalledWith({
                total_harga: 100000
            }, {
                transaction: transactionMock
            });
        });

        test('Edge case: harga satuan nol', async () => {
            await PengadaanService.buat({
                supplierId: 1,
                items: [
                    {
                        produkId: 10,
                        jumlah: 2,
                        harga_satuan: 0
                    }
                ]
            });

            expect(pengadaan.update).toHaveBeenCalledWith({
                total_harga: 0
            }, {
                transaction: transactionMock
            });
        });

        test('Edge case: stok awal produk nol', async () => {
            produk.stok = 0;

            await PengadaanService.buat(dataPengadaan);

            expect(produk.update).toHaveBeenCalledWith({
                stok: 5
            }, {
                transaction: transactionMock
            });
        });

        test('Negative: produk kedua tidak ditemukan', async () => {
            Produk.findByPk
                .mockResolvedValueOnce(produk)
                .mockResolvedValueOnce(null);

            const data = {
                supplierId: 1,
                items: [
                    {
                        produkId: 10,
                        jumlah: 5,
                        harga_satuan: 100000
                    },
                    {
                        produkId: 99,
                        jumlah: 2,
                        harga_satuan: 50000
                    }
                ]
            };

            await expect(
                PengadaanService.buat(data)
            ).rejects.toThrow('Produk 99 tidak ditemukan');

            expect(DetailPengadaan.create).toHaveBeenCalledTimes(1);
        });

    });

    // =====================================
    // 2. PENGUJIAN SEMUA PENGADAAN
    // =====================================

    describe('semua()', () => {

        test('Positive: berhasil mengambil semua data pengadaan', async () => {
            const hasil = await PengadaanService.semua();

            expect(hasil).toEqual([pengadaan]);

            expect(Pengadaan.findAll).toHaveBeenCalledWith({
                include: expect.any(Array)
            });
        });

        test('Edge case: daftar pengadaan kosong', async () => {
            Pengadaan.findAll.mockResolvedValue([]);

            const hasil = await PengadaanService.semua();

            expect(hasil).toEqual([]);
        });

        test('Edge case: daftar pengadaan berisi banyak data', async () => {
            const data = [
                pengadaan,
                {
                    ID_pengadaan: 2,
                    supplierId: 2,
                    total_harga: 300000
                }
            ];

            Pengadaan.findAll.mockResolvedValue(data);

            const hasil = await PengadaanService.semua();

            expect(hasil).toHaveLength(2);
            expect(hasil).toEqual(data);
        });

    });

});
