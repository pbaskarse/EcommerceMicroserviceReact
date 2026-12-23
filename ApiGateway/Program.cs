var builder = WebApplication.CreateBuilder(args);

builder.Services.AddReverseProxy()
    .LoadFromConfig(builder.Configuration.GetSection("ReverseProxy"));

// Reads AllowedOrigin from Render/Docker env vars, defaults to Vite localhost for local dev
var allowedOrigin = (builder.Configuration["AllowedOrigin"] ?? "http://localhost:5173").TrimEnd('/');

builder.Services.AddCors(options =>
{
    options.AddPolicy("ReactClient", policy =>
        policy.WithOrigins(allowedOrigin)
              .AllowAnyHeader()
              .AllowAnyMethod());
});

var app = builder.Build();
app.UseCors("ReactClient");
app.MapReverseProxy();
app.Run();
