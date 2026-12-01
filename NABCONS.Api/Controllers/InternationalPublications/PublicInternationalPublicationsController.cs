
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MongoDB.Driver;
using NABCONS.Api.Data;
using NABCONS.Api.Models.InternationalPublications;

namespace NABCONS.Api.Controllers.InternationalPublications;

[ApiController]
[Route("api/public/international-publications")]
[AllowAnonymous]
public class PublicInternationalPublicationsController : ControllerBase
{
    private readonly IMongoCollection<InternationalPublication> _publications;

    public PublicInternationalPublicationsController(
        MongoDbContext mongoDbContext)
    {
        _publications =
            mongoDbContext.GetCollection<InternationalPublication>(
                "InternationalPublications");
    }

    [HttpGet]
    public async Task<IActionResult> GetPublishedPublications()
    {
        var filter = Builders<InternationalPublication>.Filter.And(
            Builders<InternationalPublication>.Filter.Eq(
                x => x.IsPublished, true),
            Builders<InternationalPublication>.Filter.Eq(
                x => x.IsDeleted, false)
        );

        var publications = await _publications
            .Find(filter)
            .SortBy(x => x.DisplayOrder)
            .ThenByDescending(x => x.PublicationDate)
            .Project(x => new
            {
                x.Id,
                x.Title,
                x.Description,
                x.PublicationDate,
                x.Publisher,
                x.PdfUrl,
                x.PdfFileName,
                x.DisplayOrder
            })
            .ToListAsync();

        return Ok(new
        {
            success = true,
            total = publications.Count,
            data = publications
        });
    }
}
