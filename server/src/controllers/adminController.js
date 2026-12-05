import Post from '../models/Post.js';
import User from '../models/User.js';
import Application from '../models/Application.js';
import Registration from '../models/Registration.js';
import { getEligibleStudents, countEligibleStudents } from '../services/eligibilityService.js';
import { generatePostReportExcel } from '../services/excelService.js';
import { executeCronJobCycle } from '../services/cronService.js';
import XLSX from 'xlsx';

export const getDashboardAnalytics = async (req, res) => {
  try {
    const allPosts = await Post.find({ isArchived: false });
    const archivedCount = await Post.countDocuments({ isArchived: true });
    const totalStudents = await User.countDocuments({ role: 'STUDENT' });

    let activePostsCount = 0;
    let jobPostsCount = 0;
    let hackathonsCount = 0;
    let mandatoryCount = 0;
    let experiencesCount = 0;

    const postAnalytics = [];

    for (let post of allPosts) {
      const pObj = post.toObject({ virtuals: true });
      if (pObj.status === 'PUBLISHED' && pObj.calculatedStatus !== 'EXPIRED') {
        activePostsCount++;
      }

      if (pObj.category === 'JOB') jobPostsCount++;
      if (pObj.category === 'HACKATHON') hackathonsCount++;
      if (pObj.category === 'MANDATORY_REGISTRATION') mandatoryCount++;
      if (pObj.category === 'INTERVIEW_EXPERIENCE') experiencesCount++;

      // Detailed application/registration tracking for tracked posts
      if (pObj.category !== 'INTERVIEW_EXPERIENCE') {
        const eligibleCount = await countEligibleStudents(pObj.eligibility);
        let completedCount = 0;

        if (pObj.category === 'JOB') {
          completedCount = await Application.countDocuments({ postId: pObj._id });
        } else {
          completedCount = await Registration.countDocuments({ postId: pObj._id });
        }

        const pendingCount = Math.max(0, eligibleCount - completedCount);
        const rate = eligibleCount > 0 ? ((completedCount / eligibleCount) * 100).toFixed(1) : 0;

        postAnalytics.push({
          _id: pObj._id,
          title: pObj.title,
          category: pObj.category,
          company: pObj.company || pObj.organizer || 'N/A',
          deadline: pObj.deadline,
          calculatedStatus: pObj.calculatedStatus,
          isMandatory: pObj.isMandatory,
          eligibleStudents: eligibleCount,
          completedStudents: completedCount,
          pendingStudents: pendingCount,
          completionRate: Number(rate),
        });
      }
    }

    res.json({
      summary: {
        totalActivePosts: activePostsCount,
        jobPosts: jobPostsCount,
        hackathons: hackathonsCount,
        mandatoryRegistrations: mandatoryCount,
        interviewExperiences: experiencesCount,
        archivedPosts: archivedCount,
        totalStudents,
      },
      postAnalytics,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getTrackedStudentsList = async (req, res) => {
  try {
    const { id } = req.params;
    const { filter = 'ALL' } = req.query; // ALL, APPLIED, NOT_APPLIED

    const post = await Post.findById(id);
    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    const eligibleStudents = await getEligibleStudents(post.eligibility);
    const isJob = post.category === 'JOB';

    let applicationsMap = new Map();
    let registrationsMap = new Map();

    if (isJob) {
      const apps = await Application.find({ postId: post._id });
      apps.forEach((a) => applicationsMap.set(a.studentId.toString(), a));
    } else {
      const regs = await Registration.find({ postId: post._id });
      regs.forEach((r) => registrationsMap.set(r.studentId.toString(), r));
    }

    const studentList = [];

    for (let student of eligibleStudents) {
      const studentIdStr = student._id.toString();
      let hasAction = false;
      let actionAt = null;

      if (isJob) {
        const app = applicationsMap.get(studentIdStr);
        if (app) {
          hasAction = true;
          actionAt = app.appliedAt;
        }
      } else {
        const reg = registrationsMap.get(studentIdStr);
        if (reg) {
          hasAction = true;
          actionAt = reg.registeredAt;
        }
      }

      if (filter === 'APPLIED' && !hasAction) continue;
      if (filter === 'NOT_APPLIED' && hasAction) continue;

      studentList.push({
        _id: student._id,
        rollNumber: student.rollNumber || 'N/A',
        name: student.name,
        email: student.email,
        department: student.department || 'N/A',
        graduationYear: student.graduationYear || 'N/A',
        cgpa: student.cgpa,
        backlogs: student.backlogs,
        status: hasAction ? (isJob ? 'APPLIED' : 'REGISTERED') : (isJob ? 'NOT APPLIED' : 'NOT REGISTERED'),
        actionAt,
      });
    }

    res.json({
      post: {
        _id: post._id,
        title: post.title,
        category: post.category,
        company: post.company || post.organizer,
      },
      totalEligible: eligibleStudents.length,
      filteredCount: studentList.length,
      students: studentList,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const downloadPostExcel = async (req, res) => {
  try {
    const { id } = req.params;
    const { filter = 'ALL' } = req.query;

    const post = await Post.findById(id);
    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    const eligibleStudents = await getEligibleStudents(post.eligibility);

    let applicationsMap = new Map();
    let registrationsMap = new Map();

    if (post.category === 'JOB') {
      const apps = await Application.find({ postId: post._id });
      apps.forEach((a) => applicationsMap.set(a.studentId.toString(), a));
    } else {
      const regs = await Registration.find({ postId: post._id });
      regs.forEach((r) => registrationsMap.set(r.studentId.toString(), r));
    }

    const workbook = await generatePostReportExcel({
      post,
      students: eligibleStudents,
      applicationsMap,
      registrationsMap,
      filterType: filter,
    });

    const safeTitle = (post.company || post.title).replace(/[^a-zA-Z0-9]/g, '_');
    const fileName = `${safeTitle}_Report_${filter}.xlsx`;

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);

    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getAllStudents = async (req, res) => {
  try {
    const { search, department, graduationYear } = req.query;
    let query = { role: 'STUDENT' };

    if (department) {
      query.department = department;
    }
    if (graduationYear) {
      query.graduationYear = Number(graduationYear);
    }
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { rollNumber: { $regex: search, $options: 'i' } },
      ];
    }

    const students = await User.find(query).select('-password').sort({ rollNumber: 1, name: 1 });
    res.json({ students });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const importStudents = async (req, res) => {
  try {
    let studentDataList = [];

    // Check if uploaded file via Multer
    if (req.file) {
      const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
      const sheetName = workbook.SheetNames[0];
      studentDataList = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);
    } else if (req.body.students && Array.isArray(req.body.students)) {
      studentDataList = req.body.students;
    } else {
      return res.status(400).json({ message: 'No student file or student array provided' });
    }

    let createdCount = 0;
    let updatedCount = 0;
    let errors = [];

    for (let rawData of studentDataList) {
      try {
        const name = rawData.Name || rawData.name;
        const email = rawData.Email || rawData.email;
        const rollNumber = rawData['Roll Number'] || rawData.rollNumber;
        const department = rawData.Department || rawData.department;
        const graduationYear = rawData['Graduation Year'] || rawData.graduationYear || rawData.Batch || rawData.batch;
        const cgpa = rawData.CGPA || rawData.cgpa;
        const backlogs = rawData.Backlogs || rawData.backlogs || 0;
        const password = rawData.Password || rawData.password || 'Student@123';

        if (!email || !name) continue;

        const existing = await User.findOne({ email: email.toLowerCase() });
        if (existing) {
          existing.name = name;
          if (rollNumber) existing.rollNumber = rollNumber;
          if (department) existing.department = department;
          if (graduationYear) existing.graduationYear = Number(graduationYear);
          if (cgpa !== undefined) existing.cgpa = Number(cgpa);
          if (backlogs !== undefined) existing.backlogs = Number(backlogs);
          await existing.save();
          updatedCount++;
        } else {
          await User.create({
            name,
            email: email.toLowerCase(),
            password,
            role: 'STUDENT',
            rollNumber,
            department,
            graduationYear: Number(graduationYear),
            cgpa: Number(cgpa),
            backlogs: Number(backlogs),
          });
          createdCount++;
        }
      } catch (err) {
        errors.push(`Error importing ${rawData.email || 'row'}: ${err.message}`);
      }
    }

    res.json({
      message: `Import processed. ${createdCount} created, ${updatedCount} updated.`,
      createdCount,
      updatedCount,
      errors,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const triggerCron = async (req, res) => {
  try {
    const result = await executeCronJobCycle();
    res.json({ message: 'Manual cron cycle triggered successfully', result });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
