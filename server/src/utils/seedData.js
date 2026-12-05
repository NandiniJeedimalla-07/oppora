import User from '../models/User.js';
import Post from '../models/Post.js';
import Application from '../models/Application.js';
import Registration from '../models/Registration.js';
import Notification from '../models/Notification.js';

export const seedDatabase = async () => {
  try {
    console.log('[Seed] Checking demo accounts...');

    // Keep demo accounts available even when the database already contains
    // real/admin data. Previously, finding any ADMIN caused the entire seed
    // process to stop, which could leave the demo credentials missing.
    const ensureDemoUser = async (userData) => {
      let user = await User.findOne({ email: userData.email.toLowerCase() });

      if (!user) {
        user = await User.create(userData);
        console.log(`[Seed] Created demo user: ${userData.email}`);
      } else {
        // These are reserved demo credentials, so make sure their passwords
        // remain usable if the database already contains the demo email.
        let changed = false;
        if (user.role !== userData.role) {
          user.role = userData.role;
          changed = true;
        }

        if (userData.name && user.name !== userData.name) {
          user.name = userData.name;
          changed = true;
        }
        if (changed) await user.save();
        console.log(`[Seed] Demo user available: ${userData.email}`);
      }

      return user;
    };

    // 1. Ensure the demo admin exists independently of other admins.
    const admin = await ensureDemoUser({
      name: 'Placement Cell Officer',
      email: 'admin@college.edu',
      password: 'Admin@12345',
      role: 'ADMIN',
    });

    // 2. Ensure demo students exist independently of other students.
    const studentData = [
      {
        name: 'Alex Kumar',
        email: 'alex@student.edu',
        password: 'Student@123',
        role: 'STUDENT',
        rollNumber: '24CSE001',
        department: 'CSE',
        graduationYear: 2028,
        cgpa: 8.8,
        backlogs: 0,
      },
      {
        name: 'Priya Sharma',
        email: 'priya@student.edu',
        password: 'Student@123',
        role: 'STUDENT',
        rollNumber: '24CSE002',
        department: 'CSE',
        graduationYear: 2028,
        cgpa: 7.5,
        backlogs: 0,
      },
      {
        name: 'Rahul Verma',
        email: 'rahul@student.edu',
        password: 'Student@123',
        role: 'STUDENT',
        rollNumber: '23IT005',
        department: 'IT',
        graduationYear: 2027,
        cgpa: 9.1,
        backlogs: 0,
      },
      {
        name: 'Sneha Patel',
        email: 'sneha@student.edu',
        password: 'Student@123',
        role: 'STUDENT',
        rollNumber: '24ECE012',
        department: 'ECE',
        graduationYear: 2028,
        cgpa: 6.8,
        backlogs: 1,
      },
      {
        name: 'Rohan Gupta',
        email: 'rohan@student.edu',
        password: 'Student@123',
        role: 'STUDENT',
        rollNumber: '24CSE045',
        department: 'CSE',
        graduationYear: 2028,
        cgpa: 8.2,
        backlogs: 0,
      },
    ];

    const students = [];
    for (const data of studentData) {
      students.push(await ensureDemoUser(data));
    }

    const now = new Date();
    const dayMs = 24 * 60 * 60 * 1000;

    // 3. Create Posts
    const posts = [
      {
        title: 'TCS Software Engineer Hiring 2028',
        category: 'JOB',
        company: 'TCS',
        jobTitle: 'Software Engineer',
        location: 'Pan India',
        description: 'TCS is hiring fresh engineering graduates for Systems Engineer role across India locations. High growth opportunities and structured training provided.',
        applicationUrl: 'https://www.tcs.com/careers',
        deadline: new Date(now.getTime() + 5 * dayMs), // Active (>2 days)
        eligibility: {
          graduationYears: [2028, 2027],
          departments: ['CSE', 'IT', 'ECE'],
          minimumCGPA: 7.0,
          backlogsAllowed: 0,
        },
        status: 'PUBLISHED',
        publishedAt: new Date(now.getTime() - 2 * dayMs),
        createdBy: admin._id,
      },
      {
        title: 'Amazon Software Development Engineer - 2027 Batch',
        category: 'JOB',
        company: 'Amazon',
        jobTitle: 'Software Development Engineer',
        location: 'Bengaluru / Hyderabad / Pune',
        description: 'Amazon is hiring fresh graduates for software engineering roles in cloud, distributed systems, and customer experience teams. Great learning opportunities for 2027 graduates.',
        applicationUrl: 'https://www.amazon.jobs/en/jobs',
        deadline: new Date(2027, 11, 15, 23, 59, 59), // Expires in Dec 2027
        eligibility: {
          graduationYears: [2028, 2027],
          departments: ['CSE', 'IT', 'ECE'],
          minimumCGPA: 7.5,
          backlogsAllowed: 0,
        },
        status: 'PUBLISHED',
        publishedAt: new Date(now.getTime() - 1 * dayMs),
        createdBy: admin._id,
      },
      {
        title: 'Infosys Specialist Programmer & Digital Developer',
        category: 'JOB',
        company: 'Infosys',
        jobTitle: 'Specialist Programmer',
        location: 'Bengaluru / Hyderabad',
        description: 'Off-campus drive for Specialist Programmer role (Package: 9.5 LPA). Requires strong algorithmic problem-solving skills.',
        applicationUrl: 'https://career.infosys.com',
        deadline: new Date(now.getTime() + 1 * dayMs), // Expiring soon (within 1 day)
        eligibility: {
          graduationYears: [2028],
          departments: ['CSE', 'IT'],
          minimumCGPA: 8.0,
          backlogsAllowed: 0,
        },
        status: 'PUBLISHED',
        publishedAt: new Date(now.getTime() - 3 * dayMs),
        createdBy: admin._id,
      },
      {
        title: 'Capgemini BrandQuest 2026',
        category: 'MANDATORY_REGISTRATION',
        eventName: 'Capgemini BrandQuest',
        organizer: 'Capgemini',
        description: 'Mandatory national level corporate contest and placement assessment by Capgemini. Every eligible student must register on the official portal.',
        registrationUrl: 'https://capgemini.com/brandquest',
        deadline: new Date(now.getTime() + 1 * dayMs), // Expiring soon
        eligibility: {
          graduationYears: [2028],
          departments: ['CSE', 'IT', 'ECE'],
          minimumCGPA: 6.5,
          backlogsAllowed: 1,
        },
        isMandatory: true,
        instructions: 'Please complete your profile registration before the deadline. Keep your college ID card ready.',
        status: 'PUBLISHED',
        publishedAt: new Date(now.getTime() - 1 * dayMs),
        createdBy: admin._id,
      },
      {
        title: 'Myntra HackerRamp Campus Edition',
        category: 'HACKATHON',
        hackathonName: 'Myntra HackerRamp',
        organizer: 'Myntra',
        description: 'National level hackathon for women engineers and creative coders. Exciting cash prizes, pre-placement interviews (PPIs) and internships up for grabs.',
        registrationUrl: 'https://unstop.com/hackathons/myntra-hackerramp',
        deadline: new Date(now.getTime() + 10 * dayMs), // Active
        eligibility: {
          graduationYears: [2028, 2027],
          departments: ['CSE', 'IT', 'ECE', 'AIDS'],
          minimumCGPA: 6.0,
          backlogsAllowed: 2,
        },
        teamSize: '1 - 3 members',
        isMandatory: false,
        status: 'PUBLISHED',
        publishedAt: new Date(now.getTime() - 1 * dayMs),
        createdBy: admin._id,
      },
      {
        title: 'Google SDE Interview Experience & Preparation Guide',
        category: 'INTERVIEW_EXPERIENCE',
        company: 'Google',
        author: 'Placement Cell & Senior Alumni',
        description: 'Comprehensive breakdown of Google SDE 1 interview rounds: 1 Screening + 3 Technical Coding (DSA/Graph/DP) + 1 Googley & Leadership round. Tips on clean code, system design, and communication.',
        sourceUrl: 'https://linkedin.com/in/example-google-experience',
        sourceType: 'LINKEDIN',
        tags: ['DSA', 'Technical Interview', 'System Design', 'Google', 'Preparation'],
        status: 'PUBLISHED',
        publishedAt: new Date(now.getTime() - 5 * dayMs),
        createdBy: admin._id,
      },
    ];

    const createdPosts = [];
    for (const postData of posts) {
      const post = await Post.findOneAndUpdate(
        { title: postData.title },
        { $setOnInsert: postData },
{ returnDocument: 'after', upsert: true, setDefaultsOnInsert: true }      );
      createdPosts.push(post);
    }

    // 4. Create initial Applications & Registrations
    const alex = students[0]; // Alex Kumar
    const tcsJob = createdPosts[0];
    const capgeminiMandatory = createdPosts[3];

    await Application.findOneAndUpdate(
      { studentId: alex._id, postId: tcsJob._id },
      {
        $setOnInsert: {
          studentId: alex._id,
          postId: tcsJob._id,
          status: 'APPLIED',
          appliedAt: new Date(),
        },
      },
{ upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }    );

    await Registration.findOneAndUpdate(
      { studentId: alex._id, postId: capgeminiMandatory._id },
      {
        $setOnInsert: {
          studentId: alex._id,
          postId: capgeminiMandatory._id,
          status: 'REGISTERED',
          registeredAt: new Date(),
        },
      },
{ upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }    );

    // 5. Create initial Notifications without duplicating them on restart.
    const demoNotifications = [
      {
        userId: alex._id,
        postId: capgeminiMandatory._id,
        type: 'MANDATORY_DEADLINE_1_DAY',
        title: '⚠️ Mandatory Registration Reminder',
        message: 'Capgemini BrandQuest registration closes tomorrow. Please complete registration.',
      },
      {
        userId: students[1]._id, // Priya
        postId: createdPosts[2]._id, // Infosys
        type: 'DEADLINE_1_DAY',
        title: '🔔 Deadline Reminder',
        message: 'Infosys Specialist Programmer application deadline is tomorrow. You have not applied yet.',
      },
    ];

    for (const notification of demoNotifications) {
      const exists = await Notification.findOne({
        userId: notification.userId,
        postId: notification.postId,
        type: notification.type,
        title: notification.title,
      });
      if (!exists) {
        await Notification.create({ ...notification, sentAt: new Date() });
      }
    }

    console.log('[Seed] Database successfully seeded with demo accounts and posts.');
  } catch (error) {
    console.error('[Seed Error]', error);
    throw error;
  }
};
