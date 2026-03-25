using Microsoft.AspNetCore.Mvc;
using System;
using System.Security.Cryptography;
using System.Text;
using System.Collections.Generic;
using System.IO;
using System.Linq;

namespace AttendanceAPI.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class AuthenticationController : ControllerBase
    {
        private static readonly string pinFile = Path.Combine(Directory.GetCurrentDirectory(), "Data", "user_pin.txt");
        private static readonly string sessionFile = Path.Combine(Directory.GetCurrentDirectory(), "Data", "sessions.txt");

        static AuthenticationController()
        {
            string dataDir = Path.Combine(Directory.GetCurrentDirectory(), "Data");
            if (!Directory.Exists(dataDir))
            {
                Directory.CreateDirectory(dataDir);
            }
        }

        [HttpPost("setup-pin")]
        public IActionResult SetupPin([FromBody] PinRequest request)
        {
            try
            {
                if (request?.pin == null || request.pin.Length != 4 || !request.pin.All(char.IsDigit))
                    return BadRequest(new { message = "PIN must be 4 digits" });

                string userId = request.userId ?? "default_user";

                if (PinExists(userId))
                    return BadRequest(new { message = "PIN already exists" });

                StorePinSecurely(userId, request.pin);
                return Ok(new { message = "PIN setup successfully" });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { error = ex.Message });
            }
        }

        [HttpPost("login")]
        public IActionResult LoginWithPin([FromBody] PinRequest request)
        {
            try
            {
                if (request?.pin == null || string.IsNullOrWhiteSpace(request.pin))
                    return BadRequest(new { message = "PIN is required" });

                string userId = request.userId ?? "default_user";

                if (!VerifyPin(userId, request.pin))
                    return Unauthorized(new { message = "Invalid PIN" });

                string sessionId = Guid.NewGuid().ToString();
                string sessionToken = GenerateSessionToken();

                CreateSession(sessionId, userId, sessionToken);

                return Ok(new
                {
                    message = "Login successful",
                    sessionId = sessionId,
                    sessionToken = sessionToken,
                    userId = userId,
                    loginTime = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss")
                });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { error = ex.Message });
            }
        }

        [HttpPost("logout")]
        public IActionResult Logout([FromBody] dynamic request)
        {
            try
            {
                string sessionId = request?.sessionId;
                if (sessionId != null)
                {
                    InvalidateSession(sessionId);
                }
                return Ok(new { message = "Logged out successfully" });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { error = ex.Message });
            }
        }

        [HttpGet("validate-session/{sessionId}")]
        public IActionResult ValidateSession(string sessionId)
        {
            try
            {
                var session = GetSession(sessionId);
                if (session == null)
                    return Unauthorized(new { valid = false });

                return Ok(new { valid = true, userId = session["userId"] });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { error = ex.Message });
            }
        }

        // ============== HELPER METHODS ==============

        private bool VerifyPin(string userId, string pin)
        {
            try
            {
                if (!System.IO.File.Exists(pinFile))
                    return false;

                var lines = System.IO.File.ReadAllLines(pinFile);
                foreach (var line in lines)
                {
                    if (string.IsNullOrWhiteSpace(line)) continue;
                    var parts = line.Split('|');
                    if (parts.Length >= 2 && parts[0].Trim() == userId && parts[1].Trim() == pin)
                    {
                        return true;
                    }
                }
                return false;
            }
            catch
            {
                return false;
            }
        }

        private bool PinExists(string userId)
        {
            try
            {
                if (!System.IO.File.Exists(pinFile))
                    return false;

                var lines = System.IO.File.ReadAllLines(pinFile);
                return lines.Any(l => !string.IsNullOrWhiteSpace(l) && l.Split('|')[0].Trim() == userId);
            }
            catch
            {
                return false;
            }
        }

        private void StorePinSecurely(string userId, string pin)
        {
            try
            {
                string entry = $"{userId}|{pin}|{DateTime.Now:yyyy-MM-dd HH:mm:ss}\n";
                System.IO.File.AppendAllText(pinFile, entry);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error storing PIN: {ex.Message}");
            }
        }

        private string GenerateSessionToken()
        {
            var randomBytes = new byte[32];
            using (var rng = RandomNumberGenerator.Create())
            {
                rng.GetBytes(randomBytes);
            }
            return Convert.ToBase64String(randomBytes);
        }

        private void CreateSession(string sessionId, string userId, string token)
        {
            try
            {
                string entry = $"{sessionId}|{userId}|{token}|{DateTime.Now:yyyy-MM-dd HH:mm:ss}|active\n";
                System.IO.File.AppendAllText(sessionFile, entry);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error creating session: {ex.Message}");
            }
        }

        private Dictionary<string, string> GetSession(string sessionId)
        {
            try
            {
                if (!System.IO.File.Exists(sessionFile))
                    return null;

                var lines = System.IO.File.ReadAllLines(sessionFile);
                foreach (var line in lines)
                {
                    if (string.IsNullOrWhiteSpace(line)) continue;
                    var parts = line.Split('|');
                    if (parts.Length >= 5 && parts[0].Trim() == sessionId && parts[4].Trim() == "active")
                    {
                        return new Dictionary<string, string>
                        {
                            { "sessionId", parts[0].Trim() },
                            { "userId", parts[1].Trim() },
                            { "token", parts[2].Trim() },
                            { "loginTime", parts[3].Trim() },
                            { "status", parts[4].Trim() }
                        };
                    }
                }
                return null;
            }
            catch
            {
                return null;
            }
        }

        private void InvalidateSession(string sessionId)
        {
            try
            {
                if (!System.IO.File.Exists(sessionFile))
                    return;

                var lines = System.IO.File.ReadAllLines(sessionFile).ToList();
                for (int i = 0; i < lines.Count; i++)
                {
                    if (string.IsNullOrWhiteSpace(lines[i])) continue;
                    var parts = lines[i].Split('|');
                    if (parts.Length >= 5 && parts[0].Trim() == sessionId)
                    {
                        lines[i] = $"{parts[0]}|{parts[1]}|{parts[2]}|{parts[3]}|inactive";
                        break;
                    }
                }
                System.IO.File.WriteAllLines(sessionFile, lines);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error invalidating session: {ex.Message}");
            }
        }
    }

    public class PinRequest
    {
        public string pin { get; set; }
        public string userId { get; set; }
        public string sessionId { get; set; }
    }
}