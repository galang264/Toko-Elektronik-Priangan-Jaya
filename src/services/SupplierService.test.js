
jest.mock('../models', () => ({
    Supplier: {
        findAll: jest.fn(),
        create: jest.fn(),
        findByPk: jest.fn()
    },
    Pengadaan: {
        findAll: jest.fn()
    },
    Produk: jest.fn()
}));

const {
    Supplier,
    Pengadaan
} = require('../models');

const SupplierService = require('./SupplierService');

describe('Pengujian SupplierService', () => {

    let supplier;

    beforeEach(() => {
        jest.clearAllMocks();

        supplier = {
            ID_supplier: 1,
            nama_supplier: 'Supplier Elektronik',
            alamat: 'Bandung',
            no_hp: '08123456789'
        };

        Supplier.findAll.mockResolvedValue([supplier]);
        Supplier.findByPk.mockResolvedValue(supplier);
        Supplier.create.mockResolvedValue(supplier);
        Pengadaan.findAll.mockResolvedValue([]);
    });

    // =====================================
    // 1. PENGUJIAN SEMUA SUPPLIER
    // =====================================

    describe('semua()', () => {

        test('Positive: berhasil mengambil semua supplier', async () => {
            const hasil = await SupplierService.semua();

            expect(hasil).toEqual([supplier]);

            expect(Supplier.findAll).toHaveBeenCalledTimes(1);
        });

        test('Edge case: daftar supplier kosong', async () => {
            Supplier.findAll.mockResolvedValue([]);

            const hasil = await SupplierService.semua();

            expect(hasil).toEqual([]);
        });

        test('Edge case: daftar berisi banyak supplier', async () => {
            const data = [
                supplier,
                {
                    ID_supplier: 2,
                    nama_supplier: 'Supplier Kedua'
                }
            ];

            Supplier.findAll.mockResolvedValue(data);

            const hasil = await SupplierService.semua();

            expect(hasil).toHaveLength(2);
            expect(hasil).toEqual(data);
        });

    });

    // =====================================
    // 2. PENGUJIAN TAMBAH SUPPLIER
    // =====================================

    describe('tambah()', () => {

        test('Positive: berhasil menambahkan supplier', async () => {
            const data = {
                nama_supplier: 'Supplier Elektronik',
                alamat: 'Bandung',
                no_hp: '08123456789'
            };

            const hasil = await SupplierService.tambah(data);

            expect(hasil).toBe(supplier);

            expect(Supplier.create).toHaveBeenCalledWith(data);
        });

        test('Edge case: menambahkan supplier dengan data tambahan', async () => {
            const data = {
                nama_supplier: 'Supplier Baru',
                alamat: 'Cimahi',
                no_hp: '08111111111',
                email: 'supplier@example.com'
            };

            await SupplierService.tambah(data);

            expect(Supplier.create).toHaveBeenCalledWith(data);
        });

        test('Edge case: menambahkan supplier dengan data kosong', async () => {
            Supplier.create.mockResolvedValue({});

            const hasil = await SupplierService.tambah({});

            expect(hasil).toEqual({});

            expect(Supplier.create).toHaveBeenCalledWith({});
        });

    });

    // =====================================
    // 3. PENGUJIAN LIHAT PESANAN
    // =====================================

    describe('lihatPesanan()', () => {

        test('Positive: berhasil melihat pesanan supplier', async () => {
            const dataPesanan = [
                {
                    ID_pengadaan: 1,
                    supplierId: 1
                }
            ];

            Pengadaan.findAll.mockResolvedValue(dataPesanan);

            const hasil = await SupplierService.lihatPesanan(1);

            expect(hasil).toEqual(dataPesanan);

            expect(Supplier.findByPk).toHaveBeenCalledWith(1);

            expect(Pengadaan.findAll).toHaveBeenCalledWith({
                where: {
                    supplierId: 1
                },
                include: expect.any(Array)
            });
        });

        test('Negative: supplier tidak ditemukan', async () => {
            Supplier.findByPk.mockResolvedValue(null);

            await expect(
                SupplierService.lihatPesanan(999)
            ).rejects.toThrow('Supplier tidak ditemukan');

            expect(Pengadaan.findAll).not.toHaveBeenCalled();
        });

        test('Edge case: supplier tidak memiliki pesanan', async () => {
            Pengadaan.findAll.mockResolvedValue([]);

            const hasil = await SupplierService.lihatPesanan(1);

            expect(hasil).toEqual([]);

            expect(Pengadaan.findAll).toHaveBeenCalled();
        });

        test('Edge case: supplier memiliki beberapa pesanan', async () => {
            const dataPesanan = [
                { ID_pengadaan: 1, supplierId: 1 },
                { ID_pengadaan: 2, supplierId: 1 },
                { ID_pengadaan: 3, supplierId: 1 }
            ];

            Pengadaan.findAll.mockResolvedValue(dataPesanan);

            const hasil = await SupplierService.lihatPesanan(1);

            expect(hasil).toHaveLength(3);
            expect(hasil).toEqual(dataPesanan);
        });

        test('Edge case: ID supplier berupa string', async () => {
            const hasil = await SupplierService.lihatPesanan('1');

            expect(hasil).toEqual([]);

            expect(Supplier.findByPk).toHaveBeenCalledWith('1');

            expect(Pengadaan.findAll).toHaveBeenCalledWith({
                where: {
                    supplierId: '1'
                },
                include: expect.any(Array)
            });
        });

    });

});
