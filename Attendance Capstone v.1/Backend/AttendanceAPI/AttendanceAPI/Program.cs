using AttendanceAPI.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.FileProviders;

var builder = WebApplication.CreateBuilder(args);

// =====================================================
// CONFIGURATION
// =====================================================

// Configure to listen on port 7173 (HTTP only)
builder.WebHost.UseUrls("http://localhost:7173");

// =====================================================
// SERVICES REGISTRATION
// =====================================================

// Register Student Service with Dependency Injection
builder.Services.AddScoped<IStudentService, StudentService>();

// Add Controllers with JSON serialization options
builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        // Use camelCase for JSON property names
        options.JsonSerializerOptions.PropertyNamingPolicy = System.Text.Json.JsonNamingPolicy.CamelCase;
        // Allow reading numbers from strings in JSON
        options.JsonSerializerOptions.NumberHandling = System.Text.Json.Serialization.JsonNumberHandling.AllowReadingFromString;
        // Handle null values
        options.JsonSerializerOptions.DefaultIgnoreCondition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull;
    });

// Configure CORS to allow requests from frontend
builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
    {
        policy.AllowAnyOrigin()      // Allow requests from any origin
              .AllowAnyMethod()      // Allow GET, POST, PUT, DELETE, etc.
              .AllowAnyHeader();     // Allow any headers
    });
});

// Add Logging service
builder.Services.AddLogging(config =>
{
    config.AddConsole();
    config.SetMinimumLevel(LogLevel.Information);
});


// =====================================================
// BUILD APPLICATION
// =====================================================

var app = builder.Build();

// =====================================================
// MIDDLEWARE CONFIGURATION
// =====================================================

// Use CORS middleware (must be before authorization)
app.UseCors();

// =====================================================
// SERVE FRONTEND STATIC FILES
// =====================================================

string frontendPath = @"C:\Users\User\Desktop\Attendance Capstone v.1\Frontend";

Console.WriteLine($"Frontend path: {frontendPath}");

if (Directory.Exists(frontendPath))
{
    Console.WriteLine($"✅ Frontend folder found!");

    app.UseStaticFiles(new StaticFileOptions
    {
        FileProvider = new PhysicalFileProvider(frontendPath),
        RequestPath = ""
    });

    app.MapGet("/", async context =>
    {
        string filePath = Path.Combine(frontendPath, "student-dashboard.html");
        if (System.IO.File.Exists(filePath))
        {
            context.Response.ContentType = "text/html";
            await context.Response.SendFileAsync(filePath);
        }
        else
        {
            context.Response.StatusCode = 404;
            await context.Response.WriteAsync("student-dashboard.html not found");
        }
    });

    app.MapFallback(async context =>
    {
        if (!context.Request.Path.StartsWithSegments("/api"))
        {
            string filePath = Path.Combine(frontendPath, "student-dashboard.html");
            if (System.IO.File.Exists(filePath))
            {
                context.Response.ContentType = "text/html";
                await context.Response.SendFileAsync(filePath);
            }
        }
    });
}
else
{
    Console.WriteLine($"❌ Frontend folder NOT found at: {frontendPath}");
}

// Remove HTTPS redirection for local development
// Uncomment below only for production:
// app.UseHttpsRedirection();

// Add authorization middleware
app.UseAuthorization();

// Map controllers
app.MapControllers();

// Add health check endpoint
app.MapGet("/health", () => new { status = "healthy", timestamp = DateTime.UtcNow })
    .WithName("Health Check");

// =====================================================
// ERROR HANDLING
// =====================================================

// Global exception handler
app.UseExceptionHandler(errorApp =>
{
    errorApp.Run(async context =>
    {
        context.Response.StatusCode = 500;
        context.Response.ContentType = "application/json";

        var exceptionHandlerPathFeature = context.Features.Get<Microsoft.AspNetCore.Diagnostics.IExceptionHandlerPathFeature>();
        var exception = exceptionHandlerPathFeature?.Error;

        Console.WriteLine($"❌ Exception: {exception?.Message}");

        await context.Response.WriteAsJsonAsync(new
        {
            message = "An internal server error occurred",
            error = exception?.Message,
            statusCode = 500
        });
    });
});

// =====================================================
// STARTUP
// =====================================================

Console.WriteLine("================================");
Console.WriteLine("🎓 Attendance System API");
Console.WriteLine("================================");
Console.WriteLine($"✅ API running on http://localhost:7173");
Console.WriteLine($"📅 Started at: {DateTime.Now:yyyy-MM-dd HH:mm:ss}");
Console.WriteLine("================================");
Console.WriteLine("Available Endpoints:");
Console.WriteLine("  GET    /api/student/{studentId}");
Console.WriteLine("  PUT    /api/student/{studentId}");
Console.WriteLine("  GET    /api/student/stats");
Console.WriteLine("  POST   /api/student/attendance");
Console.WriteLine("  GET    /api/student/attendance/records");
Console.WriteLine("  GET    /api/courses");
Console.WriteLine("  POST   /api/courses");
Console.WriteLine("  GET    /health");
Console.WriteLine("================================");
Console.WriteLine("📱 Frontend: http://localhost:7173");
Console.WriteLine("================================");

app.Run();