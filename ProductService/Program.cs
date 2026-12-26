using System.Data;
using Dapper;
using Microsoft.Data.Sqlite;

var builder = WebApplication.CreateBuilder(args);

var connString = "Data Source=products.db";
builder.Services.AddScoped<IDbConnection>(_ => new SqliteConnection(connString));

var app = builder.Build();

using (var db = new SqliteConnection(connString))
{
    db.Open();
    var version = db.ExecuteScalar<int>("PRAGMA user_version;");

    if (version < 1)
    {
        db.Execute("""
            CREATE TABLE IF NOT EXISTS Products (
                Id INTEGER PRIMARY KEY AUTOINCREMENT,
                Name TEXT NOT NULL,
                Price REAL NOT NULL,
                Stock INTEGER NOT NULL
            );
            PRAGMA user_version = 1;
        """);
    }

    var count = db.ExecuteScalar<int>("SELECT COUNT(*) FROM Products");
    if (count == 0)
    {
        db.Execute("""
            INSERT INTO Products (Name, Price, Stock) VALUES 
            ('Mechanical Keyboard', 3499.00, 15),
            ('Wireless Mouse', 1299.00, 30),
            ('USB-C Hub', 1999.00, 20);
        """);
    }
}

app.MapGet("/api/products", async (IDbConnection db) =>
    await db.QueryAsync<Product>("SELECT * FROM Products"));

app.MapGet("/api/products/{id:int}", async (int id, IDbConnection db) =>
{
    var product = await db.QuerySingleOrDefaultAsync<Product>(
        "SELECT * FROM Products WHERE Id = @Id", new { Id = id });
    return product is not null ? Results.Ok(product) : Results.NotFound();
});

app.Run();

class Product
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public decimal Price { get; set; }
    public int Stock { get; set; }
}

