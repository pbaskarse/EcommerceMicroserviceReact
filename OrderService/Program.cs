using System.Data;
using Dapper;
using Microsoft.Data.Sqlite;

var builder = WebApplication.CreateBuilder(args);

var port = Environment.GetEnvironmentVariable("PORT") ?? "8080";
builder.WebHost.UseUrls($"http://0.0.0:{port}");

var dbPath = Path.Combine(Path.GetTempPath(), "orders.db");
var connString = $"Data Source={dbPath}";

SqlMapper.AddTypeHandler(new DecimalTypeHandler());
builder.Services.AddScoped<IDbConnection>(_ => new SqliteConnection(connString));

// Reads ProductServiceUrl from Render/Docker env vars, defaults to localhost for local dev
var productServiceUrl = (builder.Configuration["ProductServiceUrl"] ?? "http://localhost:5001").TrimEnd('/');
builder.Services.AddHttpClient("ProductClient", client =>
{
    client.BaseAddress = new Uri(productServiceUrl);
    client.Timeout = TimeSpan.FromSeconds(90);
    client.DefaultRequestHeaders.Add("User-Agent", "OrderService/1.0");
});

var app = builder.Build();

using (var db = new SqliteConnection(connString))
{
    db.Open();
    var version = db.ExecuteScalar<int>("PRAGMA user_version;");
    if (version < 1)
    {
        db.Execute("""
            CREATE TABLE IF NOT EXISTS Orders (
                Id INTEGER PRIMARY KEY AUTOINCREMENT,
                ProductId INTEGER NOT NULL,
                ProductName TEXT NOT NULL,
                Quantity INTEGER NOT NULL,
                TotalPrice REAL NOT NULL,
                CreatedAt TEXT NOT NULL
            );
            PRAGMA user_version = 1;
        """);
    }
}

app.MapGet("/api/orders", async (IDbConnection db) =>
    await db.QueryAsync<Order>("SELECT * FROM Orders ORDER BY Id DESC"));

app.MapPost("/api/orders", async (CreateOrderRequest req, IDbConnection db, IHttpClientFactory httpFactory) =>
{
    var client = httpFactory.CreateClient("ProductClient");
    var response = await client.GetAsync($"/api/products/{req.ProductId}");
    
    if (!response.IsSuccessStatusCode)
        return Results.BadRequest("Invalid Product ID or ProductService unavailable");

    var product = await response.Content.ReadFromJsonAsync<ProductDto>();
    if (product is null) return Results.BadRequest("Invalid Product ID");

    var total = product.Price * req.Quantity;
    var createdAt = DateTime.UtcNow.ToString("o");

    var id = await db.ExecuteScalarAsync<int>("""
        INSERT INTO Orders (ProductId, ProductName, Quantity, TotalPrice, CreatedAt)
        VALUES (@ProductId, @ProductName, @Quantity, @TotalPrice, @CreatedAt);
        SELECT last_insert_rowid();
    """, new { req.ProductId, ProductName = product.Name, req.Quantity, TotalPrice = total, CreatedAt = createdAt });

    return Results.Created($"/api/orders/{id}", new { Id = id, product.Name, req.Quantity, TotalPrice = total });
});

app.Run();

record CreateOrderRequest(int ProductId, int Quantity);
record ProductDto(int Id, string Name, decimal Price, int Stock);

class Order
{
    public int Id { get; set; }
    public int ProductId { get; set; }
    public string ProductName { get; set; } = "";
    public int Quantity { get; set; }
    public decimal TotalPrice { get; set; }
    public string CreatedAt { get; set; } = "";
}

class DecimalTypeHandler : SqlMapper.TypeHandler<decimal>
{
    public override void SetValue(IDbDataParameter parameter, decimal value)
        => parameter.Value = value;

    public override decimal Parse(object value)
        => Convert.ToDecimal(value);
}
