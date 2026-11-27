using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json.Serialization;
using Microsoft.Extensions.Caching.Memory;

namespace NABCONS.Api.Services;

/// <summary>
/// Self-hosted image captcha for the public forms.
/// No third-party service or API keys: codes are generated and kept in memory,
/// expire after 5 minutes and can be used only once.
/// </summary>
public sealed class CaptchaService : IDisposable
{
    // Excludes look-alike characters (0/O, 1/I, V/U).
    private const string Alphabet = "ABCDEFGHJKLMNPQRSTUWXYZ23456789";

    public const int CodeLength = 5;

    private static readonly TimeSpan Lifetime = TimeSpan.FromMinutes(5);

    // Own cache with a size cap so a flood of requests cannot exhaust memory.
    private readonly MemoryCache _cache = new(new MemoryCacheOptions { SizeLimit = 20_000 });

    private readonly bool _exposeAnswer;

    public CaptchaService(IConfiguration configuration, IWebHostEnvironment environment)
    {
        // Automated tests only: never active unless the environment is "Testing".
        _exposeAnswer =
            environment.IsEnvironment("Testing") &&
            configuration.GetValue<bool>("Captcha:ExposeAnswerForTesting");
    }

    public CaptchaChallenge Create()
    {
        var chars = new char[CodeLength];
        for (var i = 0; i < chars.Length; i++)
        {
            chars[i] = Alphabet[RandomNumberGenerator.GetInt32(Alphabet.Length)];
        }

        var code = new string(chars);
        var id = Convert.ToHexString(RandomNumberGenerator.GetBytes(16)).ToLowerInvariant();

        _cache.Set(id, code, new MemoryCacheEntryOptions
        {
            AbsoluteExpirationRelativeToNow = Lifetime,
            Size = 1
        });

        var svg = CaptchaRenderer.Render(code);
        var image = "data:image/svg+xml;base64," +
                    Convert.ToBase64String(Encoding.UTF8.GetBytes(svg));

        return new CaptchaChallenge(
            id,
            image,
            (int)Lifetime.TotalSeconds,
            _exposeAnswer ? code : null);
    }

    /// <summary>
    /// Checks the answer (case-insensitive). The code is removed on the first
    /// attempt, right or wrong, so it cannot be guessed repeatedly.
    /// </summary>
    public bool Validate(string? captchaId, string? answer)
    {
        if (string.IsNullOrWhiteSpace(captchaId) || string.IsNullOrWhiteSpace(answer))
            return false;

        if (!_cache.TryGetValue(captchaId, out string? expected) || expected is null)
            return false;

        _cache.Remove(captchaId);

        var supplied = Encoding.UTF8.GetBytes(answer.Trim().ToUpperInvariant());
        var correct = Encoding.UTF8.GetBytes(expected);

        return supplied.Length == correct.Length &&
               CryptographicOperations.FixedTimeEquals(supplied, correct);
    }

    public void Dispose() => _cache.Dispose();
}

public record CaptchaChallenge(
    string CaptchaId,
    string Image,
    int ExpiresInSeconds,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    string? TestAnswer);

/// <summary>
/// Draws the code as distorted dot-matrix glyphs in SVG. There are no text
/// elements in the output, so the code cannot be read from the markup.
/// </summary>
internal static class CaptchaRenderer
{
    private const int Width = 190;
    private const int Height = 64;
    private const double Cell = 5;

    private static readonly string[] Inks =
    {
        "#174d35", "#1f6b46", "#2b4a3a", "#3a5f2c", "#0f3d29", "#4a3b1f"
    };

    private static readonly Dictionary<char, string[]> Glyphs = new()
    {
        ['A'] = new[] { "01110", "10001", "10001", "11111", "10001", "10001", "10001" },
        ['B'] = new[] { "11110", "10001", "10001", "11110", "10001", "10001", "11110" },
        ['C'] = new[] { "01111", "10000", "10000", "10000", "10000", "10000", "01111" },
        ['D'] = new[] { "11110", "10001", "10001", "10001", "10001", "10001", "11110" },
        ['E'] = new[] { "11111", "10000", "10000", "11110", "10000", "10000", "11111" },
        ['F'] = new[] { "11111", "10000", "10000", "11110", "10000", "10000", "10000" },
        ['G'] = new[] { "01111", "10000", "10000", "10011", "10001", "10001", "01111" },
        ['H'] = new[] { "10001", "10001", "10001", "11111", "10001", "10001", "10001" },
        ['J'] = new[] { "00111", "00010", "00010", "00010", "00010", "10010", "01100" },
        ['K'] = new[] { "10001", "10010", "10100", "11000", "10100", "10010", "10001" },
        ['L'] = new[] { "10000", "10000", "10000", "10000", "10000", "10000", "11111" },
        ['M'] = new[] { "10001", "11011", "10101", "10101", "10001", "10001", "10001" },
        ['N'] = new[] { "10001", "11001", "10101", "10011", "10001", "10001", "10001" },
        ['P'] = new[] { "11110", "10001", "10001", "11110", "10000", "10000", "10000" },
        ['Q'] = new[] { "01110", "10001", "10001", "10001", "10101", "10010", "01101" },
        ['R'] = new[] { "11110", "10001", "10001", "11110", "10100", "10010", "10001" },
        ['S'] = new[] { "01111", "10000", "10000", "01110", "00001", "00001", "11110" },
        ['T'] = new[] { "11111", "00100", "00100", "00100", "00100", "00100", "00100" },
        ['U'] = new[] { "10001", "10001", "10001", "10001", "10001", "10001", "01110" },
        ['W'] = new[] { "10001", "10001", "10001", "10101", "10101", "10101", "01010" },
        ['X'] = new[] { "10001", "10001", "01010", "00100", "01010", "10001", "10001" },
        ['Y'] = new[] { "10001", "10001", "01010", "00100", "00100", "00100", "00100" },
        ['Z'] = new[] { "11111", "00001", "00010", "00100", "01000", "10000", "11111" },
        ['2'] = new[] { "01110", "10001", "00001", "00010", "00100", "01000", "11111" },
        ['3'] = new[] { "11110", "00001", "00001", "01110", "00001", "00001", "11110" },
        ['4'] = new[] { "00010", "00110", "01010", "10010", "11111", "00010", "00010" },
        ['5'] = new[] { "11111", "10000", "11110", "00001", "00001", "10001", "01110" },
        ['6'] = new[] { "00110", "01000", "10000", "11110", "10001", "10001", "01110" },
        ['7'] = new[] { "11111", "00001", "00010", "00100", "01000", "01000", "01000" },
        ['8'] = new[] { "01110", "10001", "10001", "01110", "10001", "10001", "01110" },
        ['9'] = new[] { "01110", "10001", "10001", "01111", "00001", "00010", "01100" },
    };

    public static string Render(string code)
    {
        var r = Random.Shared;
        var sb = new StringBuilder(16_000);

        sb.Append(
            $"<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"{Width}\" height=\"{Height}\" viewBox=\"0 0 {Width} {Height}\">");
        sb.Append("<rect width=\"100%\" height=\"100%\" fill=\"#f3f7f4\"/>");

        // Background speckle
        for (var i = 0; i < 80; i++)
        {
            sb.Append(
                $"<circle cx=\"{F(R(r, 0, Width))}\" cy=\"{F(R(r, 0, Height))}\" r=\"{F(R(r, 0.5, 1.7))}\" fill=\"#7a8f80\" fill-opacity=\"{F(R(r, 0.25, 0.6))}\"/>");
        }

        // Background curves
        for (var i = 0; i < 3; i++)
        {
            sb.Append(
                $"<path d=\"M{F(R(r, -10, 20))} {F(R(r, 5, Height - 5))} Q{F(R(r, 50, 140))} {F(R(r, -20, Height + 20))} {F(R(r, 170, Width + 10))} {F(R(r, 5, Height - 5))}\" stroke=\"#9fb5a6\" stroke-width=\"{F(R(r, 1, 2))}\" fill=\"none\"/>");
        }

        // Glyphs
        for (var i = 0; i < code.Length; i++)
        {
            var glyph = Glyphs[code[i]];
            var ink = Inks[r.Next(Inks.Length)];
            var x = 12 + i * 34 + R(r, -3, 3);
            var y = 12 + R(r, -5, 5);
            var angle = R(r, -14, 14);
            var skew = R(r, -8, 8);

            sb.Append(
                $"<g transform=\"translate({F(x)} {F(y)}) rotate({F(angle)} 12 17) skewX({F(skew)})\" fill=\"{ink}\">");

            for (var row = 0; row < glyph.Length; row++)
            {
                for (var col = 0; col < glyph[row].Length; col++)
                {
                    if (glyph[row][col] != '1')
                        continue;

                    var size = R(r, 4.2, 5.4);
                    sb.Append(
                        $"<rect x=\"{F(col * Cell + R(r, -0.7, 0.7))}\" y=\"{F(row * Cell + R(r, -0.7, 0.7))}\" width=\"{F(size)}\" height=\"{F(size)}\" rx=\"1\"/>");
                }
            }

            sb.Append("</g>");
        }

        // Foreground strike-through lines
        for (var i = 0; i < 2; i++)
        {
            sb.Append(
                $"<path d=\"M{F(R(r, 0, 15))} {F(R(r, 15, Height - 15))} C{F(R(r, 40, 80))} {F(R(r, 0, Height))} {F(R(r, 110, 150))} {F(R(r, 0, Height))} {F(R(r, 175, Width))} {F(R(r, 15, Height - 15))}\" stroke=\"{Inks[r.Next(Inks.Length)]}\" stroke-opacity=\"0.65\" stroke-width=\"{F(R(r, 1.4, 2.2))}\" fill=\"none\"/>");
        }

        sb.Append("</svg>");
        return sb.ToString();
    }

    private static double R(Random r, double min, double max) =>
        min + r.NextDouble() * (max - min);

    private static string F(double value) =>
        value.ToString("0.##", CultureInfo.InvariantCulture);
}
