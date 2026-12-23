
jest.mock('bcryptjs', () => ({
    hash: jest.fn()
}));

jest.mock('../models', () => ({
    User: {
        findOne: jest.fn(),
        findAll: jest.fn(),
        create: jest.fn()
    }
}));

const bcrypt = require('bcryptjs');
const { Op } = require('sequelize');
const { User } = require('../models');
const UserService = require('./UserService');

describe('Pengujian UserService', () => {

    beforeEach(() => {
        jest.clearAllMocks();
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    const owner = {
        ID_user: 1,
        nama: 'Admin Owner',
        role: 'owner'
    };

    const karyawan = {
        ID_user: 2,
        nama: 'Muhammad Faza',
        email: 'faza@gmail.com',
        username: 'faza123',
        password: 'password123',
        role: 'karyawan'
    };

    const dataAkun = {
        nama: 'Muhammad Faza',
        email: 'faza@gmail.com',
        username: 'faza123',
        password: 'password123',
        role: 'karyawan'
    };

    // =====================================
    // 1. PENGUJIAN MEMBUAT AKUN
    // =====================================

    describe('buat()', () => {

        test('Positive: Owner berhasil membuat akun Karyawan', async () => {
            User.findOne.mockResolvedValue(null);
            bcrypt.hash.mockResolvedValue('password_hash');
            User.create.mockResolvedValue(karyawan);

            const hasil = await UserService.buat(
                owner,
                dataAkun
            );

            expect(hasil).toEqual({
                ID_user: 2,
                nama: 'Muhammad Faza',
                username: 'faza123',
                role: 'karyawan'
            });

            expect(User.findOne).toHaveBeenCalled();
            expect(bcrypt.hash).toHaveBeenCalledWith(
                'password123',
                10
            );

            expect(User.create).toHaveBeenCalledWith({
                nama: 'Muhammad Faza',
                email: 'faza@gmail.com',
                username: 'faza123',
                password: 'password_hash',
                role: 'karyawan'
            });
        });

        test('Negative: pengguna bukan Owner', async () => {
            await expect(
                UserService.buat(
                    { role: 'karyawan' },
                    dataAkun
                )
            ).rejects.toThrow(
                'Hanya Owner yang dapat mengelola akun'
            );
        });

        test('Negative: pembuat tidak tersedia', async () => {
            await expect(
                UserService.buat(null, dataAkun)
            ).rejects.toThrow(
                'Hanya Owner yang dapat mengelola akun'
            );
        });

        test('Negative: role bukan karyawan', async () => {
            await expect(
                UserService.buat(owner, {
                    ...dataAkun,
                    role: 'owner'
                })
            ).rejects.toThrow(
                'Owner hanya dapat membuat akun Karyawan'
            );
        });

        test('Negative: nama kurang dari 3 karakter', async () => {
            await expect(
                UserService.buat(owner, {
                    ...dataAkun,
                    nama: 'Fa'
                })
            ).rejects.toThrow(
                'Nama minimal 3 karakter'
            );
        });

        test('Negative: nama tidak berupa teks', async () => {
            await expect(
                UserService.buat(owner, {
                    ...dataAkun,
                    nama: 123
                })
            ).rejects.toThrow(
                'Nama minimal 3 karakter'
            );
        });

        test('Negative: format email tidak valid', async () => {
            await expect(
                UserService.buat(owner, {
                    ...dataAkun,
                    email: 'email-salah'
                })
            ).rejects.toThrow(
                'Format email tidak valid'
            );
        });

        test('Negative: username kurang dari 4 karakter', async () => {
            await expect(
                UserService.buat(owner, {
                    ...dataAkun,
                    username: 'abc'
                })
            ).rejects.toThrow(
                'Username 4-20 karakter (huruf, angka, underscore)'
            );
        });

        test('Negative: username mengandung karakter khusus', async () => {
            await expect(
                UserService.buat(owner, {
                    ...dataAkun,
                    username: 'faza@123'
                })
            ).rejects.toThrow(
                'Username 4-20 karakter (huruf, angka, underscore)'
            );
        });

        test('Negative: password kurang dari 6 karakter', async () => {
            await expect(
                UserService.buat(owner, {
                    ...dataAkun,
                    password: '12345'
                })
            ).rejects.toThrow(
                'Password minimal 6 karakter'
            );
        });

        test('Negative: akun sudah terdaftar', async () => {
            User.findOne.mockResolvedValue(karyawan);

            await expect(
                UserService.buat(owner, dataAkun)
            ).rejects.toThrow('User sudah terdaftar');

            expect(User.create).not.toHaveBeenCalled();
        });

        test('Edge case: nama dan email memiliki spasi atau huruf besar', async () => {
            User.findOne.mockResolvedValue(null);
            bcrypt.hash.mockResolvedValue('password_hash');

            User.create.mockResolvedValue({
                ...karyawan,
                nama: 'Muhammad Faza',
                email: 'faza@gmail.com',
                username: 'faza123'
            });

            const hasil = await UserService.buat(owner, {
                ...dataAkun,
                nama: ' Muhammad Faza ',
                email: ' FAZA@GMAIL.COM ',
                username: ' faza123 '
            });

            expect(User.create).toHaveBeenCalledWith({
                nama: 'Muhammad Faza',
                email: 'faza@gmail.com',
                username: 'faza123',
                password: 'password_hash',
                role: 'karyawan'
            });

            expect(hasil.nama).toBe('Muhammad Faza');
        });

        test('Edge case: username tepat 20 karakter', async () => {
            User.findOne.mockResolvedValue(null);
            bcrypt.hash.mockResolvedValue('password_hash');

            const username = 'abcdefghijklmnopqrst';

            User.create.mockResolvedValue({
                ...karyawan,
                username
            });

            const hasil = await UserService.buat(owner, {
                ...dataAkun,
                username
            });

            expect(hasil.username).toBe(username);
        });

        test('Negative: gagal menyimpan karena username atau email duplikat', async () => {
            User.findOne.mockResolvedValue(null);
            bcrypt.hash.mockResolvedValue('password_hash');

            User.create.mockRejectedValue({
                name: 'SequelizeUniqueConstraintError'
            });

            await expect(
                UserService.buat(owner, dataAkun)
            ).rejects.toThrow('User sudah terdaftar');
        });

        test('Negative: gagal menyimpan data pengguna', async () => {
            User.findOne.mockResolvedValue(null);
            bcrypt.hash.mockResolvedValue('password_hash');

            jest.spyOn(console, 'error').mockImplementation(() => {});

            User.create.mockRejectedValue(
                new Error('Database error')
            );

            await expect(
                UserService.buat(owner, dataAkun)
            ).rejects.toThrow(
                'Tidak dapat menyimpan data pengguna'
            );
        });
    });

    // =====================================
    // 2. PENGUJIAN DAFTAR PENGGUNA
    // =====================================

    describe('daftar()', () => {

        test('Positive: Owner berhasil melihat semua pengguna', async () => {
            User.findAll.mockResolvedValue([karyawan]);

            const hasil = await UserService.daftar(owner);

            expect(hasil).toEqual([karyawan]);

            expect(User.findAll).toHaveBeenCalledWith({
                where: {},
                attributes: [
                    'ID_user',
                    'nama',
                    'email',
                    'username',
                    'role',
                    'createdAt'
                ],
                order: [['ID_user', 'ASC']]
            });
        });

        test('Positive: Owner berhasil melihat pengguna berdasarkan role', async () => {
            User.findAll.mockResolvedValue([karyawan]);

            const hasil = await UserService.daftar(
                owner,
                'karyawan'
            );

            expect(hasil).toEqual([karyawan]);

            expect(User.findAll).toHaveBeenCalledWith({
                where: {
                    role: 'karyawan'
                },
                attributes: [
                    'ID_user',
                    'nama',
                    'email',
                    'username',
                    'role',
                    'createdAt'
                ],
                order: [['ID_user', 'ASC']]
            });
        });

        test('Negative: pengguna bukan Owner', async () => {
            await expect(
                UserService.daftar({
                    role: 'karyawan'
                })
            ).rejects.toThrow(
                'Hanya Owner yang dapat melihat data pengguna'
            );
        });

        test('Negative: user tidak tersedia', async () => {
            await expect(
                UserService.daftar(null)
            ).rejects.toThrow(
                'Hanya Owner yang dapat melihat data pengguna'
            );
        });

        test('Negative: role tidak valid', async () => {
            await expect(
                UserService.daftar(owner, 'admin')
            ).rejects.toThrow('Role tidak valid');
        });

        test('Edge case: daftar pengguna kosong', async () => {
            User.findAll.mockResolvedValue([]);

            const hasil = await UserService.daftar(owner);

            expect(hasil).toEqual([]);
            expect(User.findAll).toHaveBeenCalled();
        });

        test('Positive: Owner melihat pengguna dengan role pelanggan', async () => {
            const pelanggan = {
                ...karyawan,
                role: 'pelanggan'
            };

            User.findAll.mockResolvedValue([pelanggan]);

            const hasil = await UserService.daftar(
                owner,
                'pelanggan'
            );

            expect(hasil).toEqual([pelanggan]);

            expect(User.findAll).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: {
                        role: 'pelanggan'
                    }
                })
            );
        });
    });

});

