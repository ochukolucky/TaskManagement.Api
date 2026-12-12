using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using TaskManagement.Application.Auth;
using TaskManagement.Application.Tasks;
using TaskManagement.Domain.Enums;

namespace TaskManagement.IntegrationTests;

public static class TestApi
{
    public static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() }
    };

    public const string Password = "Passw0rd!x";

    /// Registers a brand-new user (unique email) and returns a client already carrying their access token.
    public static async Task<(HttpClient Client, AuthResponse Auth)> NewUserAsync(this ApiFactory factory)
    {
        var client = factory.CreateClient();
        var email = $"user-{Guid.NewGuid():N}@test.local";

        var res = await client.PostAsJsonAsync("/api/auth/register", new RegisterRequest("Test User", email, Password), Json);
        res.EnsureSuccessStatusCode();

        var auth = (await res.Content.ReadFromJsonAsync<AuthResponse>(Json))!;
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", auth.AccessToken);
        return (client, auth);
    }

    public static async Task<TaskResponse> CreateTaskAsync(this HttpClient client, string title, int dueInDays = 3, TaskPriority priority = TaskPriority.Medium)
    {
        var res = await client.PostAsJsonAsync("/api/tasks",
            new CreateTaskRequest(title, null, DateTimeOffset.UtcNow.AddDays(dueInDays), priority), Json);
        res.EnsureSuccessStatusCode();
        return (await res.Content.ReadFromJsonAsync<TaskResponse>(Json))!;
    }

    public static async Task<JsonElement> ReadProblemAsync(this HttpResponseMessage response)
    {
        var body = await response.Content.ReadAsStringAsync();
        return JsonDocument.Parse(body).RootElement.Clone();
    }
}