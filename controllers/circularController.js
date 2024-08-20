const Circular = require('../models/Circular');
const Department = require('../models/Department');
const User = require('../models/User');

exports.createCircular = async (req, res) => {
  const { title, description, targetType, targetId } = req.body;

  try {
    const circular = await Circular.create({
      title,
      description,
      targetType,
      targetId,
    });

    res.status(201).json(circular);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error });
  }
};

exports.getAllCirculars = async (req, res) => {
  try {
    const circulars = await Circular.findAll();
    res.status(200).json(circulars);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error });
  }
};

exports.getCircularById = async (req, res) => {
  const { id } = req.params;

  try {
    const circular = await Circular.findByPk(id);
    if (!circular) {
      return res.status(404).json({ message: 'Circular not found' });
    }
    res.status(200).json(circular);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error });
  }
};

exports.deleteCircular = async (req, res) => {
  const { id } = req.params;

  try {
    const circular = await Circular.findByPk(id);
    if (!circular) {
      return res.status(404).json({ message: 'Circular not found' });
    }

    await circular.destroy();
    res.status(200).json({ message: 'Circular deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error });
  }
};
