using System.Net;

namespace TaskManagement.IntegrationTests;

public sealed class HealthApiTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    [Fact]
    public async Task Health_reports_healthy_when_sql_server_is_reachable()
    {
        var res = await factory.CreateClient().GetAsync("/health");

        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        Assert.Equal("Healthy", await res.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task Correlation_id_is_echoed_when_valid_and_generated_when_missing()
    {
        var client = factory.CreateClient();

        var request = new HttpRequestMessage(HttpMethod.Get, "/health/live");
        request.Headers.Add("X-Correlation-ID", "abc-123");
        var echoed = await client.SendAsync(request);
        Assert.Equal("abc-123", echoed.Headers.GetValues("X-Correlation-ID").Single());

        var generated = await client.GetAsync("/health/live");
        Assert.True(generated.Headers.Contains("X-Correlation-ID"));
    }
}