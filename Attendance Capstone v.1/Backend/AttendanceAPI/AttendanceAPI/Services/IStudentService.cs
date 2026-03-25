using AttendanceAPI.Models;
using System.Collections.Generic;

namespace AttendanceAPI.Services
{
    public interface IStudentService
    {
        // Profile Management
        Student GetStudentProfile(string studentId);
        Student UpdateStudentProfile(string studentId, StudentDTO studentDTO);
        Student CreateStudentProfile(string studentId, StudentDTO studentDTO); // FIX: new method for upsert

        // Attendance Management
        Attendance RecordAttendance(string studentId, AttendanceDTO attendanceDTO);
        List<Attendance> GetStudentAttendanceRecords(string studentId);
        dynamic GetAttendanceStatistics(string studentId);
        bool DeleteAttendanceRecord(int recordId);

        // Course Management
        List<Course> GetStudentCourses(string studentId);
        Course AddCourse(string studentId, CourseDTO courseDTO);
        bool RemoveCourse(int courseId);

        // Reports
        dynamic GetWeeklyReport(string studentId);
        dynamic GetMonthlyReport(string studentId);
    }
}