using System.Net;
using System.Net.Http.Json;
using TaskManagement.Application.Auth;

namespace TaskManagement.IntegrationTests;

public sealed class AuthApiTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private static Task<HttpResponseMessage> Post(HttpClient c, string url, object body) =>
        c.PostAsJsonAsync(url, body, TestApi.Json);

    [Fact]
    public async Task Register_returns_201_with_tokens()
    {
        var client = factory.CreateClient();

        var res = await Post(client, "/api/auth/register",
            new RegisterRequest("Ada", $"ada-{Guid.NewGuid():N}@test.local", TestApi.Password));

        Assert.Equal(HttpStatusCode.Created, res.StatusCode);
        var auth = await res.Content.ReadFromJsonAsync<AuthResponse>(TestApi.Json);
        Assert.False(string.IsNullOrWhiteSpace(auth!.AccessToken));
        Assert.False(string.IsNullOrWhiteSpace(auth.RefreshToken));
    }

    [Fact]
    public async Task Register_with_duplicate_email_returns_409_problem_details_with_traceId()
    {
        var client = factory.CreateClient();
        var request = new RegisterRequest("Ada", $"dup-{Guid.NewGuid():N}@test.local", TestApi.Password);

        await Post(client, "/api/auth/register", request);
        var second = await Post(client, "/api/auth/register", request with { Email = request.Email.ToUpperInvariant() });

        Assert.Equal(HttpStatusCode.Conflict, second.StatusCode);   // email is normalized, so case doesn't matter
        var problem = await second.ReadProblemAsync();
        Assert.Equal(409, problem.GetProperty("status").GetInt32());
        Assert.True(problem.TryGetProperty("traceId", out _));
    }

    [Fact]
    public async Task Register_with_weak_password_returns_400_with_field_errors()
    {
        var res = await Post(factory.CreateClient(), "/api/auth/register",
            new RegisterRequest("Ada", $"weak-{Guid.NewGuid():N}@test.local", "weak"));

        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
        var problem = await res.ReadProblemAsync();
        Assert.True(problem.GetProperty("errors").TryGetProperty("password", out _));
        Assert.True(problem.TryGetProperty("traceId", out _));
    }

    [Fact]
    public async Task Login_with_wrong_password_returns_401()
    {
        var (_, auth) = await factory.NewUserAsync();

        var res = await Post(factory.CreateClient(), "/api/auth/login", new LoginRequest(auth.User.Email, "Wrong-Password1"));

        Assert.Equal(HttpStatusCode.Unauthorized, res.StatusCode);
        Assert.True((await res.ReadProblemAsync()).TryGetProperty("traceId", out _));
    }

    [Fact]
    public async Task Protected_endpoint_without_token_returns_401_problem_details()
    {
        var res = await factory.CreateClient().GetAsync("/api/tasks");

        Assert.Equal(HttpStatusCode.Unauthorized, res.StatusCode);
        var problem = await res.ReadProblemAsync();
        Assert.Equal(401, problem.GetProperty("status").GetInt32());
        Assert.True(problem.TryGetProperty("traceId", out _));
    }

    [Fact]
    public async Task Refresh_rotates_tokens_and_reusing_the_old_one_revokes_the_whole_family()
    {
        var (_, first) = await factory.NewUserAsync();
        var client = factory.CreateClient();

        var rotated = await Post(client, "/api/auth/refresh", new RefreshTokenRequest(first.RefreshToken));
        Assert.Equal(HttpStatusCode.OK, rotated.StatusCode);
        var second = (await rotated.Content.ReadFromJsonAsync<AuthResponse>(TestApi.Json))!;
        Assert.NotEqual(first.RefreshToken, second.RefreshToken);

        // Replaying the OLD token = theft signal
        var replay = await Post(client, "/api/auth/refresh", new RefreshTokenRequest(first.RefreshToken));
        Assert.Equal(HttpStatusCode.Unauthorized, replay.StatusCode);

        // ...which also kills the legitimate new token
        var afterReplay = await Post(client, "/api/auth/refresh", new RefreshTokenRequest(second.RefreshToken));
        Assert.Equal(HttpStatusCode.Unauthorized, afterReplay.StatusCode);
    }

    [Fact]
    public async Task Logout_revokes_the_refresh_token()
    {
        var (_, auth) = await factory.NewUserAsync();
        var client = factory.CreateClient();

        var logout = await Post(client, "/api/auth/logout", new RefreshTokenRequest(auth.RefreshToken));
        Assert.Equal(HttpStatusCode.NoContent, logout.StatusCode);

        var refresh = await Post(client, "/api/auth/refresh", new RefreshTokenRequest(auth.RefreshToken));
        Assert.Equal(HttpStatusCode.Unauthorized, refresh.StatusCode);
    }
}