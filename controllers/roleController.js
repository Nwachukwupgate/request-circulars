const Role = require('../models/Role');

exports.createRole = async (req, res) => {
  const { name, permissions } = req.body;
  const companyId = req.user?.companyId;

  if (!companyId) {
    return res.status(403).json({ message: 'Company context required' });
  }

  try {
    const role = await Role.create({ name, companyId, permissions: permissions || {} });
    res.status(201).json(role);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error });
  }
};

exports.getAllRoles = async (req, res) => {
  try {
    const companyId = req.user?.companyId;
    
    if (!companyId) {
      return res.status(403).json({ message: 'Company context required' });
    }

    const roles = await Role.findAll({
      where: { companyId }
    });
    res.status(200).json(roles);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error });
  }
};

exports.getRoleById = async (req, res) => {
  const { id } = req.params;
  const companyId = req.user?.companyId;

  if (!companyId) {
    return res.status(403).json({ message: 'Company context required' });
  }

  try {
    const role = await Role.findOne({
      where: { id, companyId }
    });
    
    if (!role) {
      return res.status(404).json({ message: 'Role not found' });
    }
    res.status(200).json(role);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error });
  }
};

exports.deleteRole = async (req, res) => {
  const { id } = req.params;
  const companyId = req.user?.companyId;

  if (!companyId) {
    return res.status(403).json({ message: 'Company context required' });
  }

  try {
    const role = await Role.findOne({
      where: { id, companyId }
    });
    
    if (!role) {
      return res.status(404).json({ message: 'Role not found' });
    }

    await role.destroy();
    res.status(200).json({ message: 'Role deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error });
  }
};
