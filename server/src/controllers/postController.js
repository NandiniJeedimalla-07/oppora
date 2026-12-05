import Post from '../models/Post.js';
import Application from '../models/Application.js';
import Registration from '../models/Registration.js';
import Notification from '../models/Notification.js';
import { getEligibleStudents, countEligibleStudents, isStudentEligible } from '../services/eligibilityService.js';
import User from '../models/User.js';

export const previewEligibility = async (req, res) => {
  try {
    const { eligibility } = req.body;
    const totalEligible = await countEligibleStudents(eligibility);

    // Group count by department & graduation year for detailed breakdown
    const eligibleStudents = await getEligibleStudents(eligibility);
    const departmentBreakdown = {};
    const yearBreakdown = {};

    eligibleStudents.forEach((st) => {
      const dept = st.department || 'Unknown';
      const year = st.graduationYear || 'Unknown';

      departmentBreakdown[dept] = (departmentBreakdown[dept] || 0) + 1;
      yearBreakdown[year] = (yearBreakdown[year] || 0) + 1;
    });

    res.json({
      totalEligible,
      departmentBreakdown,
      yearBreakdown,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const createPost = async (req, res) => {
  try {
    const {
      title,
      category,
      company,
      hackathonName,
      eventName,
      organizer,
      jobTitle,
      location,
      description,
      applicationUrl,
      registrationUrl,
      sourceUrl,
      sourceType,
      deadline,
      eligibility,
      otherEligibility,
      teamSize,
      instructions,
      isMandatory,
      isHiringRelated,
      tags,
      author,
      docUrl,
      status,
    } = req.body;

    const isMandatoryFinal = category === 'MANDATORY_REGISTRATION' ? true : Boolean(isMandatory);

    const post = await Post.create({
      title,
      category,
      company,
      hackathonName,
      eventName,
      organizer,
      jobTitle,
      location,
      description,
      applicationUrl,
      registrationUrl,
      sourceUrl,
      sourceType: sourceType || 'PLACEMENT_CELL',
      deadline: deadline ? new Date(deadline) : undefined,
      eligibility: eligibility || { graduationYears: [], departments: [], minimumCGPA: 0, backlogsAllowed: 0 },
      otherEligibility,
      teamSize,
      instructions,
      isMandatory: isMandatoryFinal,
      isHiringRelated,
      tags: Array.isArray(tags) ? tags : typeof tags === 'string' ? tags.split(',').map((t) => t.trim()) : [],
      author,
      docUrl,
      status: status || 'DRAFT',
      publishedAt: status === 'PUBLISHED' ? new Date() : undefined,
      createdBy: req.user._id,
    });

    // If directly created as PUBLISHED, send NEW_POST notification to eligible students
    if (post.status === 'PUBLISHED') {
      await notifyEligibleStudentsForNewPost(post);
    }

    res.status(201).json({ message: 'Post created successfully', post });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const publishPost = async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    post.status = 'PUBLISHED';
    post.publishedAt = new Date();
    await post.save();

    // Send notifications to eligible students
    await notifyEligibleStudentsForNewPost(post);

    res.json({ message: 'Post published successfully', post });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const notifyEligibleStudentsForNewPost = async (post) => {
  try {
    const eligibleStudents = await getEligibleStudents(post.eligibility);
    if (!eligibleStudents || eligibleStudents.length === 0) return;

    const isMandatory = post.isMandatory || post.category === 'MANDATORY_REGISTRATION';
    const title = isMandatory
      ? `📢 New Mandatory Registration: ${post.title}`
      : `📢 New Opportunity Posted: ${post.title}`;

    const message = isMandatory
      ? `${post.title} is mandatory for your batch. Registration deadline: ${post.deadline ? new Date(post.deadline).toLocaleDateString() : 'N/A'}`
      : `New ${post.category.toLowerCase().replace('_', ' ')}: ${post.title} has been published by Placement Cell.`;

    const notifications = eligibleStudents.map((st) => ({
      userId: st._id,
      postId: post._id,
      type: 'NEW_POST',
      title,
      message,
    }));

    await Notification.insertMany(notifications);
  } catch (err) {
    console.error('Failed to send new post notifications:', err.message);
  }
};

export const getPosts = async (req, res) => {
  try {
    const { category, search, status, applicationStatus, isArchived } = req.query;

    let query = {};

    // Archival filter: students never see archived posts; admins can filter by isArchived flag
    if (req.user.role === 'STUDENT') {
      query.isArchived = false;
      query.status = 'PUBLISHED';
    } else {
      if (isArchived === 'true') {
        query.isArchived = true;
      } else if (isArchived === 'false') {
        query.isArchived = false;
      }
    }

    if (category) {
      query.category = category;
    }

    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { company: { $regex: search, $options: 'i' } },
        { hackathonName: { $regex: search, $options: 'i' } },
        { eventName: { $regex: search, $options: 'i' } },
        { tags: { $regex: search, $options: 'i' } },
      ];
    }

    let posts = await Post.find(query).sort({ createdAt: -1 }).populate('createdBy', 'name email');

    // Filter by calculated status (ACTIVE, EXPIRING SOON, EXPIRED) if requested
    if (status && status !== 'ALL') {
      posts = posts.filter((p) => p.calculatedStatus === status);
    }

    // If user is STUDENT, check eligibility and attach student application/registration status
    let resultPosts = [];

    if (req.user.role === 'STUDENT') {
      const student = req.user;

      // Fetch all applications & registrations by this student
      const userApps = await Application.find({ studentId: student._id });
      const userRegs = await Registration.find({ studentId: student._id });

      const appliedPostIds = new Set(userApps.map((a) => a.postId.toString()));
      const registeredPostIds = new Set(userRegs.map((r) => r.postId.toString()));

      for (let p of posts) {
        const pObj = p.toObject({ virtuals: true });

        // Check if student is eligible (Interview experiences are visible to all)
        if (pObj.category !== 'INTERVIEW_EXPERIENCE' && !isStudentEligible(student, pObj.eligibility)) {
          continue;
        }

        // Attach personal status
        if (pObj.category === 'JOB') {
          pObj.studentStatus = appliedPostIds.has(pObj._id.toString()) ? 'APPLIED' : 'NOT APPLIED';
        } else if (pObj.category === 'HACKATHON' || pObj.category === 'MANDATORY_REGISTRATION') {
          pObj.studentStatus = registeredPostIds.has(pObj._id.toString()) ? 'REGISTERED' : 'NOT REGISTERED';
        } else {
          pObj.studentStatus = 'N/A';
        }

        // Completed items belong in My Applications / My Registrations, not the pending feeds.
        if (pObj.category === 'JOB' && pObj.studentStatus === 'APPLIED') {
          continue;
        }
        if (
          (pObj.category === 'HACKATHON' || pObj.category === 'MANDATORY_REGISTRATION') &&
          pObj.studentStatus === 'REGISTERED'
        ) {
          continue;
        }

        // Preserve optional status filtering for admin/student views that explicitly request it.
        if (applicationStatus && applicationStatus !== 'ALL') {
          if (pObj.studentStatus !== applicationStatus) {
            continue;
          }
        }

        resultPosts.push(pObj);
      }
    } else {
      // For Admin, convert to objects with virtual calculatedStatus
      resultPosts = posts.map((p) => p.toObject({ virtuals: true }));
    }

    res.json({ posts: resultPosts });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getPostById = async (req, res) => {
  try {
    const post = await Post.findById(req.params.id).populate('createdBy', 'name email');
    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    const postObj = post.toObject({ virtuals: true });

    if (req.user.role === 'STUDENT') {
      if (postObj.category === 'JOB') {
        const app = await Application.findOne({ studentId: req.user._id, postId: post._id });
        postObj.studentStatus = app ? 'APPLIED' : 'NOT APPLIED';
      } else if (postObj.category === 'HACKATHON' || postObj.category === 'MANDATORY_REGISTRATION') {
        const reg = await Registration.findOne({ studentId: req.user._id, postId: post._id });
        postObj.studentStatus = reg ? 'REGISTERED' : 'NOT REGISTERED';
      }
    } else if (req.user.role === 'ADMIN') {
      // Include live statistics for Admin
      const totalEligible = await countEligibleStudents(post.eligibility);
      let countAction = 0;

      if (post.category === 'JOB') {
        countAction = await Application.countDocuments({ postId: post._id });
      } else if (post.category === 'HACKATHON' || post.category === 'MANDATORY_REGISTRATION') {
        countAction = await Registration.countDocuments({ postId: post._id });
      }

      postObj.analytics = {
        totalEligible,
        completedCount: countAction,
        pendingCount: Math.max(0, totalEligible - countAction),
        completionRate: totalEligible > 0 ? ((countAction / totalEligible) * 100).toFixed(1) : 0,
      };
    }

    res.json({ post: postObj });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const updatePost = async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    Object.assign(post, req.body);
    if (post.category === 'MANDATORY_REGISTRATION') {
      post.isMandatory = true;
    }

    await post.save();
    res.json({ message: 'Post updated successfully', post: post.toObject({ virtuals: true }) });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const archivePost = async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    post.isArchived = true;
    post.archivedAt = new Date();
    await post.save();

    res.json({ message: 'Post archived successfully', post });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const deletePost = async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    await post.deleteOne();
    res.json({ message: 'Post deleted permanently' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
