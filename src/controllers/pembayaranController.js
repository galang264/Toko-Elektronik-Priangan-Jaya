
const S = require('../services/PembayaranService');

exports.proses = async (req, res) => {
    const hasil = await S.proses({
        ...req.body,
        user: req.user
    });

    res.status(201).json(hasil);
};
