import cron from 'node-cron';
import Post from '../models/Post.js';
import Application from '../models/Application.js';
import Registration from '../models/Registration.js';
import Notification from '../models/Notification.js';
import { getEligibleStudents } from './eligibilityService.js';

export const executeCronJobCycle = async () => {
  console.log('[Cron Service] Running scheduled post lifecycle and notification cycle...');
  const now = new Date();

  try {
    // 1. ARCHIVAL JOB: Archive posts expired for more than 7 days
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const archiveResult = await Post.updateMany(
      {
        deadline: { $lt: sevenDaysAgo },
        isArchived: { $ne: true },
        status: 'PUBLISHED',
      },
      {
        $set: { isArchived: true, archivedAt: now },
      }
    );
    if (archiveResult.modifiedCount > 0) {
      console.log(`[Cron Service] Archived ${archiveResult.modifiedCount} posts expired over 7 days ago.`);
    }

    // 2. DEADLINE NOTIFICATION JOBS: Find non-archived published posts with deadlines
    const activePosts = await Post.find({
      status: 'PUBLISHED',
      isArchived: false,
      deadline: { $gte: now },
    });

    for (const post of activePosts) {
      const deadlineDate = new Date(post.deadline);
      const diffTimeMs = deadlineDate.getTime() - now.getTime();
      const diffHours = diffTimeMs / (1000 * 60 * 60);

      // Determine reminder type needed:
      // 2-day reminder: between 24h and 48h
      // 1-day reminder: less than 24h
      let is2DayWindow = diffHours > 24 && diffHours <= 48;
      let is1DayWindow = diffHours <= 24;

      if (!is2DayWindow && !is1DayWindow) continue;

      const isMandatory = post.isMandatory || post.category === 'MANDATORY_REGISTRATION';
      const notificationType2Day = isMandatory ? 'MANDATORY_DEADLINE_2_DAYS' : 'DEADLINE_2_DAYS';
      const notificationType1Day = isMandatory ? 'MANDATORY_DEADLINE_1_DAY' : 'DEADLINE_1_DAY';

      const targetType = is2DayWindow ? notificationType2Day : notificationType1Day;
      const daysText = is2DayWindow ? '2 days' : 'tomorrow';

      // Get eligible students for this post
      const eligibleStudents = await getEligibleStudents(post.eligibility);
      if (!eligibleStudents || eligibleStudents.length === 0) continue;

      // Get students who already applied/registered
      let completedStudentIdsSet = new Set();
      if (post.category === 'JOB') {
        const apps = await Application.find({ postId: post._id });
        apps.forEach((a) => completedStudentIdsSet.add(a.studentId.toString()));
      } else {
        const regs = await Registration.find({ postId: post._id });
        regs.forEach((r) => completedStudentIdsSet.add(r.studentId.toString()));
      }

      // Filter eligible students who have NOT completed application/registration
      const pendingStudents = eligibleStudents.filter(
        (st) => !completedStudentIdsSet.has(st._id.toString())
      );

      for (const student of pendingStudents) {
        // Prevent duplicate notification of this exact type for this post + user
        const existingNotif = await Notification.findOne({
          userId: student._id,
          postId: post._id,
          type: targetType,
        });

        if (!existingNotif) {
          const actionWord = post.category === 'JOB' ? 'applied for' : 'registered for';
          const title = isMandatory
            ? `⚠️ Mandatory Deadline Reminder`
            : `🔔 Deadline Reminder`;
          const message = isMandatory
            ? `Mandatory registration for ${post.title} closes ${daysText}. You have not registered yet.`
            : `${post.title} deadline is ${daysText}. You have not marked yourself as ${actionWord}.`;

          await Notification.create({
            userId: student._id,
            postId: post._id,
            type: targetType,
            title,
            message,
            sentAt: now,
          });
        }
      }
    }

    console.log('[Cron Service] Cron cycle completed successfully.');
    return { success: true, timestamp: now };
  } catch (error) {
    console.error('[Cron Service Error]', error);
    return { success: false, error: error.message };
  }
};

// Initialize node-cron schedule (every hour at top of hour, or configurable)
export const initCronScheduler = () => {
  // Run every hour
  cron.schedule('0 * * * *', () => {
    executeCronJobCycle();
  });
  console.log('[Cron Service] Scheduler initialized (running hourly).');
};
