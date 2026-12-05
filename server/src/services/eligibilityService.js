import User from '../models/User.js';

export const buildEligibilityQuery = (eligibility = {}) => {
  const query = { role: 'STUDENT' };

  if (eligibility.graduationYears && eligibility.graduationYears.length > 0) {
    query.graduationYear = { $in: eligibility.graduationYears.map(Number) };
  }

  if (eligibility.departments && eligibility.departments.length > 0) {
    query.department = { $in: eligibility.departments };
  }

  if (eligibility.minimumCGPA !== undefined && eligibility.minimumCGPA !== null && eligibility.minimumCGPA > 0) {
    query.cgpa = { $gte: Number(eligibility.minimumCGPA) };
  }

  if (eligibility.backlogsAllowed !== undefined && eligibility.backlogsAllowed !== null) {
    query.backlogs = { $lte: Number(eligibility.backlogsAllowed) };
  }

  return query;
};

export const getEligibleStudents = async (eligibility) => {
  const query = buildEligibilityQuery(eligibility);
  return await User.find(query).select('-password');
};

export const countEligibleStudents = async (eligibility) => {
  const query = buildEligibilityQuery(eligibility);
  return await User.countDocuments(query);
};

export const isStudentEligible = (student, eligibility = {}) => {
  if (!student || student.role !== 'STUDENT') return false;

  if (eligibility.graduationYears && eligibility.graduationYears.length > 0) {
    if (!eligibility.graduationYears.map(Number).includes(Number(student.graduationYear))) {
      return false;
    }
  }

  if (eligibility.departments && eligibility.departments.length > 0) {
    if (!eligibility.departments.includes(student.department)) {
      return false;
    }
  }

  if (eligibility.minimumCGPA !== undefined && eligibility.minimumCGPA !== null && eligibility.minimumCGPA > 0) {
    if (student.cgpa < Number(eligibility.minimumCGPA)) {
      return false;
    }
  }

  if (eligibility.backlogsAllowed !== undefined && eligibility.backlogsAllowed !== null) {
    if (student.backlogs > Number(eligibility.backlogsAllowed)) {
      return false;
    }
  }

  return true;
};
