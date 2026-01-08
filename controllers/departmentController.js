const Department = require('../models/Department');
const User = require('../models/User');

exports.createDepartment = async (req, res) => {
  const { name } = req.body;
  const companyId = req.user?.companyId;

  if (!companyId) {
    return res.status(403).json({ message: 'Company context required' });
  }

  try {
    const department = await Department.create({ name, companyId });
    res.status(201).json(department);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error });
  }
};

exports.getAllDepartments = async (req, res) => {
  try {
    const companyId = req.user?.companyId;
    
    if (!companyId) {
      return res.status(403).json({ message: 'Company context required' });
    }

    const departments = await Department.findAll({
      where: { companyId }
    });
    res.status(200).json(departments);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error });
  }
};

exports.getDepartmentById = async (req, res) => {
  const { id } = req.params;
  const companyId = req.user?.companyId;

  if (!companyId) {
    return res.status(403).json({ message: 'Company context required' });
  }

  try {
    const department = await Department.findOne({
      where: { id, companyId },
      include: [
        {
          model: User,
          as: 'users',
          attributes: ['id', 'firstName', 'surname', 'email', 'employeeType', 'roleId'],
          where: { companyId }
        }
      ],
    });

    if (!department) {
      return res.status(404).json({ message: 'Department not found' });
    }
    res.status(200).json(department);
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: 'Server error', error });
  }
};

exports.getDepartmentEmployees = async (req, res) => {
  const { id } = req.params;
  const companyId = req.user?.companyId;

  if (!companyId) {
    return res.status(403).json({ message: 'Company context required' });
  }

  try {
    const department = await Department.findOne({
      where: { id, companyId },
      include: [
        {
          model: User,
          as: 'users',
          attributes: ['id', 'firstName', 'surname', 'email', 'employeeType', 'roleId'],
          where: { companyId }
        }
      ],
    });

    if (!department) {
      return res.status(404).json({ message: 'Department not found' });
    }

    res.status(200).json(department.users); 
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error', error });
  }
};


exports.deleteDepartment = async (req, res) => {
  const { id } = req.params;
  const companyId = req.user?.companyId;

  if (!companyId) {
    return res.status(403).json({ message: 'Company context required' });
  }

  try {
    const department = await Department.findOne({
      where: { id, companyId }
    });
    
    if (!department) {
      return res.status(404).json({ message: 'Department not found' });
    }

    await department.destroy();
    res.status(200).json({ message: 'Department deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error });
  }
};
