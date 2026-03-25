using Microsoft.AspNetCore.Mvc;
using AttendanceAPI.Models;
using AttendanceAPI.Services;
using System.Collections.Generic;

namespace AttendanceAPI.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class AttendanceController : ControllerBase
    {
        // ============================================
        // SESSION VALIDATION MIDDLEWARE
        // ============================================

        private bool ValidateSessionHeader()
        {
            if (!Request.Headers.TryGetValue("X-Session-Id", out var sessionId))
                return false;

            return !string.IsNullOrWhiteSpace(sessionId);
        }

        // ============================================
        // ADD STUDENT
        // ============================================

        [HttpPost("add-student")]
        public IActionResult AddStudent([FromBody] Student student)
        {
            if (!ValidateSessionHeader())
                return Unauthorized(new { message = "Invalid session" });

            if (student == null || string.IsNullOrWhiteSpace(student.Id) ||
                string.IsNullOrWhiteSpace(student.FullName))
                return BadRequest(new { message = "Student ID and FullName are required." });

            if (DataService.StudentExists(student.Id))
                return BadRequest(new { message = "Student already exists." });

            DataService.AddStudent(student);

            return Ok(new { message = "Student added successfully.", studentId = student.Id });
        }

        // ============================================
        // GET STUDENTS
        // ============================================

        [HttpGet("students")]
        public IActionResult GetStudents()
        {
            if (!ValidateSessionHeader())
                return Unauthorized(new { message = "Invalid session" });

            return Ok(DataService.GetStudents());
        }

        // ============================================
        // REMOVE STUDENT
        // ============================================

        [HttpDelete("remove-student/{id}")]
        public IActionResult RemoveStudent(string id)
        {
            if (!ValidateSessionHeader())
                return Unauthorized(new { message = "Invalid session" });

            if (!DataService.StudentExists(id))
                return NotFound(new { message = "Student not found." });

            DataService.RemoveStudent(id);

            return Ok(new { message = "Student removed successfully." });
        }

        // ============================================
        // MARK ATTENDANCE
        // ============================================

        [HttpPost("mark-attendance")]
        public IActionResult MarkAttendance([FromBody] Attendance attendance)
        {
            if (!ValidateSessionHeader())
                return Unauthorized(new { message = "Invalid session" });

            if (attendance == null || string.IsNullOrWhiteSpace(attendance.StudentId) ||
                string.IsNullOrWhiteSpace(attendance.Status))
                return BadRequest(new { message = "Student ID and Status required." });

            if (!DataService.StudentExists(attendance.StudentId))
                return BadRequest(new { message = "Student not found." });

            DataService.AddAttendance(attendance);

            return Ok(new
            {
                message = "Attendance recorded.",
                studentId = attendance.StudentId,
                status = attendance.Status,
                date = System.DateTime.Now.ToString("yyyy-MM-dd")
            });
        }

        // ============================================
        // MARK ATTENDANCE BATCH (BULK)
        // ============================================

        [HttpPost("mark-attendance-batch")]
        public IActionResult MarkAttendanceBatch([FromBody] List<Attendance> attendanceRecords)
        {
            if (!ValidateSessionHeader())
                return Unauthorized(new { message = "Invalid session" });

            if (attendanceRecords == null || attendanceRecords.Count == 0)
                return BadRequest(new { message = "Attendance records required." });

            int successCount = 0;
            int failureCount = 0;

            foreach (var record in attendanceRecords)
            {
                if (DataService.StudentExists(record.StudentId))
                {
                    DataService.AddAttendance(record);
                    successCount++;
                }
                else
                {
                    failureCount++;
                }
            }

            return Ok(new
            {
                message = $"Batch processed: {successCount} success, {failureCount} failed",
                successful = successCount,
                failed = failureCount
            });
        }

        // ============================================
        // GET ATTENDANCE SUMMARY
        // ============================================

        [HttpGet("summary")]
        public IActionResult GetSummary()
        {
            if (!ValidateSessionHeader())
                return Unauthorized(new { message = "Invalid session" });

            var (present, absent) = DataService.GetAttendanceSummary();
            return Ok(new
            {
                present = present,
                absent = absent,
                total = present + absent,
                percentage = present + absent > 0 ? Math.Round((double)present / (present + absent) * 100, 2) : 0
            });
        }

        // ============================================
        // GET SUMMARY BY DATE
        // ============================================

        [HttpGet("summary-by-date")]
        public IActionResult GetSummaryByDate(string date)
        {
            if (!ValidateSessionHeader())
                return Unauthorized(new { message = "Invalid session" });

            var (present, absent) = DataService.GetSummaryByDate(date);
            return Ok(new
            {
                date = date,
                present = present,
                absent = absent,
                total = present + absent
            });
        }

        // ============================================
        // GET SUMMARY BY STUDENT
        // ============================================

        [HttpGet("summary-by-student")]
        public IActionResult GetSummaryByStudent(string id)
        {
            if (!ValidateSessionHeader())
                return Unauthorized(new { message = "Invalid session" });

            var (present, absent) = DataService.GetSummaryByStudent(id);
            var (percentage, p, a, total) = DataService.GetAttendancePercentage(id);

            return Ok(new
            {
                studentId = id,
                present = present,
                absent = absent,
                total = total,
                percentage = percentage
            });
        }

        // ============================================
        // GET ABSENT BY DATE
        // ============================================

        [HttpGet("absent-by-date")]
        public IActionResult GetAbsentByDate(string date)
        {
            if (!ValidateSessionHeader())
                return Unauthorized(new { message = "Invalid session" });

            if (string.IsNullOrWhiteSpace(date))
                return BadRequest(new { message = "Date is required." });

            var absentStudents = DataService.GetAbsentByDate(date);
            return Ok(new
            {
                date = date,
                count = absentStudents.Count,
                students = absentStudents
            });
        }

        // ============================================
        // GET PRESENT BY DATE
        // ============================================

        [HttpGet("present-by-date")]
        public IActionResult GetPresentByDate(string date)
        {
            if (!ValidateSessionHeader())
                return Unauthorized(new { message = "Invalid session" });

            if (string.IsNullOrWhiteSpace(date))
                return BadRequest(new { message = "Date is required." });

            var presentStudents = DataService.GetPresentByDate(date);
            return Ok(new
            {
                date = date,
                count = presentStudents.Count,
                students = presentStudents
            });
        }

        // ============================================
        // GET STUDENT ATTENDANCE HISTORY
        // ============================================

        [HttpGet("student-history/{studentId}")]
        public IActionResult GetStudentHistory(string studentId)
        {
            if (!ValidateSessionHeader())
                return Unauthorized(new { message = "Invalid session" });

            var history = DataService.GetStudentAttendanceHistory(studentId);
            return Ok(new
            {
                studentId = studentId,
                records = history,
                count = history.Count
            });
        }

        // ============================================
        // GET ATTENDANCE BY DATE RANGE
        // ============================================

        [HttpGet("attendance-range")]
        public IActionResult GetAttendanceByDateRange(string startDate, string endDate)
        {
            if (!ValidateSessionHeader())
                return Unauthorized(new { message = "Invalid session" });

            var records = DataService.GetAttendanceByDateRange(startDate, endDate);
            return Ok(new
            {
                startDate = startDate,
                endDate = endDate,
                records = records,
                count = records.Count
            });
        }

        // ============================================
        // GET STATISTICS
        // ============================================

        [HttpGet("statistics")]
        public IActionResult GetStatistics()
        {
            if (!ValidateSessionHeader())
                return Unauthorized(new { message = "Invalid session" });

            var stats = DataService.GetAttendanceStatistics();
            return Ok(stats);
        }

        // ============================================
        // GET ATTENDANCE DATES
        // ============================================

        [HttpGet("attendance-dates")]
        public IActionResult GetAttendanceDates()
        {
            if (!ValidateSessionHeader())
                return Unauthorized(new { message = "Invalid session" });

            var dates = DataService.GetAttendanceDates();
            return Ok(new
            {
                dates = dates,
                count = dates.Count
            });
        }

        // ============================================
        // EXPORT ATTENDANCE AS CSV
        // ============================================

        [HttpGet("export-csv")]
        public IActionResult ExportAttendanceAsCSV(string date = "")
        {
            if (!ValidateSessionHeader())
                return Unauthorized(new { message = "Invalid session" });

            var csv = DataService.ExportAttendanceAsCSV(date);
            return Ok(new
            {
                filename = $"attendance_{date ?? "all"}_{System.DateTime.Now:yyyy-MM-dd_HHmmss}.csv",
                data = csv
            });
        }

        // ============================================
        // DELETE ATTENDANCE RECORD
        // ============================================

        [HttpDelete("delete-record/{studentId}/{date}")]
        public IActionResult DeleteAttendanceRecord(string studentId, string date)
        {
            if (!ValidateSessionHeader())
                return Unauthorized(new { message = "Invalid session" });

            bool deleted = DataService.DeleteAttendanceRecord(studentId, date);

            if (deleted)
                return Ok(new { message = "Attendance record deleted successfully." });

            return NotFound(new { message = "Attendance record not found." });
        }

        // ============================================
        // UPDATE ATTENDANCE STATUS
        // ============================================

        [HttpPut("update-record/{studentId}/{date}/{newStatus}")]
        public IActionResult UpdateAttendanceStatus(string studentId, string date, string newStatus)
        {
            if (!ValidateSessionHeader())
                return Unauthorized(new { message = "Invalid session" });

            bool updated = DataService.UpdateAttendanceStatus(studentId, date, newStatus);

            if (updated)
                return Ok(new { message = "Attendance status updated successfully." });

            return NotFound(new { message = "Attendance record not found." });
        }

        // ============================================
        // GET SECTIONS (PLACEHOLDER)
        // ============================================

        [HttpGet("sections")]
        public IActionResult GetSections()
        {
            if (!ValidateSessionHeader())
                return Unauthorized(new { message = "Invalid session" });

            var sections = DataService.GetSections();
            return Ok(sections);
        }

        // ============================================
        // CREATE SECTION (PLACEHOLDER)
        // ============================================

        [HttpPost("create-section")]
        public IActionResult CreateSection([FromBody] dynamic section)
        {
            if (!ValidateSessionHeader())
                return Unauthorized(new { message = "Invalid session" });

            try
            {
                DataService.CreateSection(section);
                return Ok(new { message = "Section created successfully." });
            }
            catch (Exception ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }
    }
}