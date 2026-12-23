
jest.mock('bcryptjs', () => ({
    hash: jest.fn(),
    compare: jest.fn()
}));

jest.mock('jsonwebtoken', () => ({
    sign: jest.fn()
}));

jest.mock('../utils/mailer', () => ({
    kirimEmail: jest.fn()
}));

jest.mock('../models', () => ({
    User: {
        findOne: jest.fn(),
        create: jest.fn()
    }
}));

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { Op } = require('sequelize');

const { User } = require('../models');
const { kirimEmail } = require('../utils/mailer');

const AuthService = require('./AuthService');

describe('Pengujian AuthService', () => {

    let user;
    let dataRegistrasi;

    beforeEach(() => {
        jest.clearAllMocks();

        process.env.JWT_SECRET = 'secret-test';

        user = {
            ID_user: 1,
            nama: 'Muhammad Faza',
            email: 'faza@example.com',
            username: 'faza123',
            password: 'hashed-password',
            role: 'pelanggan',
            update: jest.fn().mockResolvedValue(true)
        };

        dataRegistrasi = {
            nama: 'Muhammad Faza',
            email: 'FAZA@example.com',
            username: 'faza123',
            password: 'password123'
        };

        User.findOne.mockResolvedValue(null);
        User.create.mockResolvedValue(user);

        bcrypt.hash.mockResolvedValue('hashed-password');
        bcrypt.compare.mockResolvedValue(true);

        jwt.sign.mockReturnValue('jwt-token');

        kirimEmail.mockResolvedValue(true);
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    // =====================================
    // 1. REGISTRASI
    // =====================================

    describe('registrasi()', () => {

        test('Positive: berhasil registrasi pelanggan', async () => {
            const hasil = await AuthService.registrasi(dataRegistrasi);

            expect(hasil).toEqual({
                ID_user: 1,
                nama: 'Muhammad Faza',
                username: 'faza123',
                role: 'pelanggan'
            });

            expect(User.create).toHaveBeenCalledWith({
                nama: 'Muhammad Faza',
                email: 'faza@example.com',
                username: 'faza123',
                password: 'hashed-password',
                role: 'pelanggan'
            });

            expect(bcrypt.hash).toHaveBeenCalledWith(
                'password123',
                10
            );
        });

        test('Negative: data registrasi kosong', async () => {
            await expect(
                AuthService.registrasi({})
            ).rejects.toThrow('Format Tidak Valid');
        });

        test('Negative: nama kurang dari 3 karakter', async () => {
            await expect(
                AuthService.registrasi({
                    ...dataRegistrasi,
                    nama: 'Fa'
                })
            ).rejects.toThrow('Format Tidak Valid');
        });

        test('Negative: email tidak valid', async () => {
            await expect(
                AuthService.registrasi({
                    ...dataRegistrasi,
                    email: 'email-salah'
                })
            ).rejects.toThrow('Format Tidak Valid');
        });

        test('Negative: username tidak valid', async () => {
            await expect(
                AuthService.registrasi({
                    ...dataRegistrasi,
                    username: 'abc'
                })
            ).rejects.toThrow('Format Tidak Valid');
        });

        test('Negative: password kurang dari 6 karakter', async () => {
            await expect(
                AuthService.registrasi({
                    ...dataRegistrasi,
                    password: '123'
                })
            ).rejects.toThrow('Format Tidak Valid');
        });

        test('Negative: user sudah terdaftar', async () => {
            User.findOne.mockResolvedValue(user);

            await expect(
                AuthService.registrasi(dataRegistrasi)
            ).rejects.toThrow('User sudah terdaftar');

            expect(User.create).not.toHaveBeenCalled();
        });

        test('Negative: terjadi duplikasi saat menyimpan user', async () => {
            const error = new Error('Duplicate');
            error.name = 'SequelizeUniqueConstraintError';

            User.create.mockRejectedValue(error);

            await expect(
                AuthService.registrasi(dataRegistrasi)
            ).rejects.toThrow('User sudah terdaftar');
        });

        test('Negative: database gagal menyimpan user', async () => {
            jest.spyOn(console, 'error').mockImplementation(() => {});

            User.create.mockRejectedValue(
                new Error('Database error')
            );

            await expect(
                AuthService.registrasi(dataRegistrasi)
            ).rejects.toThrow('Tidak Dapat Menyimpan Data');
        });

        test('Edge case: nama dan email memiliki spasi', async () => {
            await AuthService.registrasi({
                nama: '  Muhammad Faza  ',
                email: '  FAZA@EXAMPLE.COM  ',
                username: 'faza123',
                password: 'password123'
            });

            expect(User.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    nama: 'Muhammad Faza',
                    email: 'faza@example.com'
                })
            );
        });

    });

    // =====================================
    // 2. LOGIN
    // =====================================

    describe('login()', () => {

        test('Positive: berhasil login pelanggan', async () => {
            User.findOne.mockResolvedValue(user);
            bcrypt.compare.mockResolvedValue(true);

            const hasil = await AuthService.login({
                username: 'faza123',
                password: 'password123'
            });

            expect(hasil).toEqual({
                token: 'jwt-token',
                user: {
                    ID_user: 1,
                    nama: 'Muhammad Faza',
                    username: 'faza123',
                    role: 'pelanggan'
                }
            });

            expect(bcrypt.compare).toHaveBeenCalledWith(
                'password123',
                'hashed-password'
            );

            expect(jwt.sign).toHaveBeenCalledWith(
                {
                    id: 1,
                    role: 'pelanggan'
                },
                'secret-test',
                {
                    expiresIn: '1d'
                }
            );
        });

        test('Negative: username tidak diisi', async () => {
            await expect(
                AuthService.login({
                    password: 'password123'
                })
            ).rejects.toThrow(
                'Username dan password wajib diisi'
            );
        });

        test('Negative: password tidak diisi', async () => {
            await expect(
                AuthService.login({
                    username: 'faza123'
                })
            ).rejects.toThrow(
                'Username dan password wajib diisi'
            );
        });

        test('Negative: username kosong', async () => {
            await expect(
                AuthService.login({
                    username: '   ',
                    password: 'password123'
                })
            ).rejects.toThrow(
                'Username dan password wajib diisi'
            );
        });

        test('Negative: JWT_SECRET tidak tersedia', async () => {
            delete process.env.JWT_SECRET;

            await expect(
                AuthService.login({
                    username: 'faza123',
                    password: 'password123'
                })
            ).rejects.toThrow(
                'Konfigurasi JWT_SECRET belum tersedia'
            );

            expect(User.findOne).not.toHaveBeenCalled();
        });

        test('Negative: pengguna tidak ditemukan', async () => {
            User.findOne.mockResolvedValue(null);

            await expect(
                AuthService.login({
                    username: 'faza123',
                    password: 'password123'
                })
            ).rejects.toThrow('Username/Password Salah');
        });

        test('Negative: password salah', async () => {
            User.findOne.mockResolvedValue(user);
            bcrypt.compare.mockResolvedValue(false);

            await expect(
                AuthService.login({
                    username: 'faza123',
                    password: 'salah123'
                })
            ).rejects.toThrow('Username/Password Salah');
        });

        test('Negative: role pengguna tidak valid', async () => {
            User.findOne.mockResolvedValue({
                ...user,
                role: 'admin'
            });

            bcrypt.compare.mockResolvedValue(true);

            await expect(
                AuthService.login({
                    username: 'faza123',
                    password: 'password123'
                })
            ).rejects.toThrow('Role pengguna tidak valid');
        });

        test('Edge case: login dengan role owner', async () => {
            User.findOne.mockResolvedValue({
                ...user,
                role: 'owner'
            });

            bcrypt.compare.mockResolvedValue(true);

            const hasil = await AuthService.login({
                username: 'faza123',
                password: 'password123'
            });

            expect(hasil.user.role).toBe('owner');
        });

        test('Edge case: login dengan role karyawan', async () => {
            User.findOne.mockResolvedValue({
                ...user,
                role: 'karyawan'
            });

            bcrypt.compare.mockResolvedValue(true);

            const hasil = await AuthService.login({
                username: 'faza123',
                password: 'password123'
            });

            expect(hasil.user.role).toBe('karyawan');
        });

    });

    // =====================================
    // 3. LUPA PASSWORD
    // =====================================

    describe('lupaPassword()', () => {

        test('Positive: berhasil mengirim OTP ke email', async () => {
            jest.spyOn(crypto, 'randomInt')
                .mockReturnValue(123456);

            User.findOne.mockResolvedValue(user);

            const hasil = await AuthService.lupaPassword(
                'FAZA@EXAMPLE.COM'
            );

            expect(hasil).toEqual({
                message: 'Kode reset password telah dikirim ke email.'
            });

            expect(user.update).toHaveBeenCalledWith(
                expect.objectContaining({
                    resetToken: expect.any(String),
                    resetExpire: expect.any(Date)
                })
            );

            expect(kirimEmail).toHaveBeenCalledWith(
                expect.objectContaining({
                    to: 'faza@example.com',
                    text: expect.stringContaining('123456'),
                    html: expect.stringContaining('123456')
                })
            );
        });

        test('Negative: format email tidak valid', async () => {
            await expect(
                AuthService.lupaPassword('email-salah')
            ).rejects.toThrow('Format email tidak valid');
        });

        test('Negative: email kosong', async () => {
            await expect(
                AuthService.lupaPassword('')
            ).rejects.toThrow('Format email tidak valid');
        });

        test('Negative: email tidak ditemukan', async () => {
            User.findOne.mockResolvedValue(null);

            await expect(
                AuthService.lupaPassword('faza@example.com')
            ).rejects.toThrow('Email tidak ditemukan');
        });

        test('Negative: pengiriman email gagal', async () => {
            jest.spyOn(console, 'error').mockImplementation(() => {});

            jest.spyOn(crypto, 'randomInt')
                .mockReturnValue(123456);

            User.findOne.mockResolvedValue(user);

            kirimEmail.mockRejectedValue(
                new Error('Email server error')
            );

            await expect(
                AuthService.lupaPassword('faza@example.com')
            ).rejects.toThrow(
                'Gagal mengirim kode OTP. Silakan coba kembali.'
            );

            expect(user.update).toHaveBeenLastCalledWith({
                resetToken: null,
                resetExpire: null
            });
        });

        test('Edge case: OTP memiliki enam digit', async () => {
            jest.spyOn(crypto, 'randomInt')
                .mockReturnValue(12345);

            User.findOne.mockResolvedValue(user);

            await AuthService.lupaPassword('faza@example.com');

            expect(kirimEmail).toHaveBeenCalledWith(
                expect.objectContaining({
                    text: expect.stringContaining('012345')
                })
            );
        });

    });

    // =====================================
    // 4. RESET PASSWORD
    // =====================================

    describe('resetPassword()', () => {

        test('Positive: berhasil mengganti password', async () => {
            User.findOne.mockResolvedValue(user);

            const hasil = await AuthService.resetPassword(
                '123456',
                'passwordbaru'
            );

            expect(hasil).toEqual({
                message: 'Password berhasil diubah'
            });

            expect(User.findOne).toHaveBeenCalledWith({
                where: {
                    resetToken: crypto
                        .createHash('sha256')
                        .update('123456')
                        .digest('hex'),
                    resetExpire: {
                        [Op.gt]: expect.any(Date)
                    }
                }
            });

            expect(user.update).toHaveBeenCalledWith({
                password: 'hashed-password',
                resetToken: null,
                resetExpire: null
            });

            expect(bcrypt.hash).toHaveBeenCalledWith(
                'passwordbaru',
                10
            );
        });

        test('Negative: OTP tidak diisi', async () => {
            await expect(
                AuthService.resetPassword('', 'passwordbaru')
            ).rejects.toThrow(
                'Kode OTP harus terdiri dari 6 angka'
            );
        });

        test('Negative: OTP kurang dari enam digit', async () => {
            await expect(
                AuthService.resetPassword('12345', 'passwordbaru')
            ).rejects.toThrow(
                'Kode OTP harus terdiri dari 6 angka'
            );
        });

        test('Negative: OTP mengandung huruf', async () => {
            await expect(
                AuthService.resetPassword('12AB56', 'passwordbaru')
            ).rejects.toThrow(
                'Kode OTP harus terdiri dari 6 angka'
            );
        });

        test('Negative: password baru kurang dari 6 karakter', async () => {
            await expect(
                AuthService.resetPassword('123456', '123')
            ).rejects.toThrow(
                'Password minimal 6 karakter'
            );
        });

        test('Negative: OTP salah atau kedaluwarsa', async () => {
            User.findOne.mockResolvedValue(null);

            await expect(
                AuthService.resetPassword(
                    '123456',
                    'passwordbaru'
                )
            ).rejects.toThrow(
                'Kode OTP salah atau sudah kedaluwarsa'
            );

            expect(user.update).not.toHaveBeenCalled();
        });

        test('Edge case: password baru tepat 6 karakter', async () => {
            User.findOne.mockResolvedValue(user);

            const hasil = await AuthService.resetPassword(
                '123456',
                '123456'
            );

            expect(hasil.message).toBe(
                'Password berhasil diubah'
            );

            expect(bcrypt.hash).toHaveBeenCalledWith(
                '123456',
                10
            );
        });

    });

});
