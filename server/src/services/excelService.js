import ExcelJS from 'exceljs';

export const generatePostReportExcel = async ({ post, students, applicationsMap, registrationsMap, filterType = 'ALL' }) => {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Placement Cell Management System';
  workbook.created = new Date();

  const isJob = post.category === 'JOB';
  const actionLabel = isJob ? 'Application Status' : 'Registration Status';
  const actionDateLabel = isJob ? 'Applied At' : 'Registered At';

  const sheet = workbook.addWorksheet(`${post.company || post.organizer || post.title}`.substring(0, 30));

  // Add Title Header Block
  sheet.mergeCells('A1:L1');
  const titleCell = sheet.getCell('A1');
  titleCell.value = `${post.title} - ${isJob ? 'Job Application Report' : 'Mandatory/Event Registration Report'}`;
  titleCell.font = { name: 'Arial', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E40AF' } }; // Blue-800
  titleCell.alignment = { horizontal: 'center', vertical: 'middle' };

  sheet.getRow(1).height = 35;

  // Metadata Sub-header
  sheet.mergeCells('A2:L2');
  const metaCell = sheet.getCell('A2');
  metaCell.value = `Category: ${post.category} | Deadline: ${post.deadline ? new Date(post.deadline).toLocaleDateString() : 'N/A'} | Filter: ${filterType}`;
  metaCell.font = { name: 'Arial', size: 10, italic: true, color: { argb: 'FF374151' } };
  metaCell.alignment = { horizontal: 'center', vertical: 'middle' };
  sheet.getRow(2).height = 20;

  // Blank row
  sheet.addRow([]);

  // Table Column Headers
  const headerRow = sheet.addRow([
    'Roll Number',
    'Name',
    'College Email',
    'Personal Email',
    'Contact Number',
    'Department',
    'Batch',
    'CGPA',
    'Backlogs',
    'Resume Link',
    actionLabel,
    actionDateLabel,
  ]);

  headerRow.height = 24;
  headerRow.eachCell((cell) => {
    cell.font = { name: 'Arial', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF3B82F6' } }; // Blue-500
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFD1D5DB' } },
      bottom: { style: 'medium', color: { argb: 'FF1E40AF' } },
      left: { style: 'thin', color: { argb: 'FFD1D5DB' } },
      right: { style: 'thin', color: { argb: 'FFD1D5DB' } },
    };
  });

  // Populate Student Rows
  students.forEach((student) => {
    const studentIdStr = student._id.toString();
    let hasAction = false;
    let actionDate = 'N/A';

    if (isJob) {
      const app = applicationsMap.get(studentIdStr);
      if (app) {
        hasAction = true;
        actionDate = new Date(app.appliedAt).toLocaleString();
      }
    } else {
      const reg = registrationsMap.get(studentIdStr);
      if (reg) {
        hasAction = true;
        actionDate = new Date(reg.registeredAt).toLocaleString();
      }
    }

    // Apply Filter FilterType (ALL, APPLIED/REGISTERED, NOT_APPLIED/NOT_REGISTERED)
    if (filterType === 'APPLIED' && !hasAction) return;
    if (filterType === 'NOT_APPLIED' && hasAction) return;

    const statusText = hasAction ? (isJob ? 'APPLIED' : 'REGISTERED') : (isJob ? 'NOT APPLIED' : 'NOT REGISTERED');

    const row = sheet.addRow([
      student.rollNumber || 'N/A',
      student.name,
      student.email,
      student.personalEmail || 'N/A',
      student.contactNumber || 'N/A',
      student.department || 'N/A',
      student.graduationYear || 'N/A',
      student.cgpa !== undefined ? student.cgpa : 'N/A',
      student.backlogs !== undefined ? student.backlogs : 0,
      student.resumeUrl || 'N/A',
      statusText,
      actionDate,
    ]);

    row.height = 20;

    // Cell styling
    row.eachCell((cell, colNumber) => {
      cell.font = { name: 'Arial', size: 10 };
      cell.alignment = { vertical: 'middle', horizontal: colNumber === 1 || colNumber === 6 || colNumber === 7 || colNumber === 11 ? 'center' : 'left' };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFE5E7EB' } },
        bottom: { style: 'thin', color: { argb: 'FFE5E7EB' } },
        left: { style: 'thin', color: { argb: 'FFE5E7EB' } },
        right: { style: 'thin', color: { argb: 'FFE5E7EB' } },
      };

      // Format Resume URL as clickable Hyperlink if present
      if (colNumber === 10 && student.resumeUrl && student.resumeUrl !== 'N/A') {
        cell.value = { text: 'View Resume', hyperlink: student.resumeUrl };
        cell.font = { name: 'Arial', size: 10, color: { argb: 'FF2563EB' }, underline: true };
      }

      // Highlight Status column (colNumber === 11)
      if (colNumber === 11) {
        if (hasAction) {
          cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FF15803D' } }; // Green
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDCFCE7' } };
        } else {
          cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFB91C1C' } }; // Red
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } };
        }
      }
    });
  });

  // Adjust column widths automatically
  sheet.columns.forEach((column) => {
    let maxLen = 12;
    column.eachCell({ includeEmpty: true }, (cell) => {
      const cellVal = cell.value?.text || cell.value;
      const len = cellVal ? cellVal.toString().length : 0;
      if (len > maxLen) maxLen = len;
    });
    column.width = Math.min(maxLen + 4, 40);
  });

  return workbook;
};
