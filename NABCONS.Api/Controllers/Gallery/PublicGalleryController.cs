
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MongoDB.Driver;
using NABCONS.Api.Data;
using NABCONS.Api.Models.Gallery;

namespace NABCONS.Api.Controllers.Gallery;

[ApiController]
[Route("api/public/gallery")]
[AllowAnonymous]
public class PublicGalleryController : ControllerBase
{
    private readonly IMongoCollection<GallerySection> _sections;
    private readonly IMongoCollection<GalleryImage> _images;

    public PublicGalleryController(MongoDbContext mongoDb)
    {
        _sections = mongoDb.GetCollection<GallerySection>("GallerySections");
        _images = mongoDb.GetCollection<GalleryImage>("GalleryImages");
    }

    [HttpGet]
    public async Task<IActionResult> GetPublishedGallery()
    {
        var sections = await _sections
            .Find(x => x.IsPublished)
            .SortBy(x => x.DisplayOrder)
            .ThenBy(x => x.Title)
            .ToListAsync();

        var records = new List<object>();

        foreach (var section in sections)
        {
            var images = await _images
                .Find(x => x.SectionId == section.Id)
                .SortBy(x => x.DisplayOrder)
                .ToListAsync();

            records.Add(new
            {
                id = section.Id,
                title = section.Title,
                slug = section.Slug,
                description = section.Description,
                displayOrder = section.DisplayOrder,
                images = images.Select(image => new
                {
                    id = image.Id,
                    imageUrl = image.ImageUrl,
                    caption = image.Caption,
                    altText = image.AltText,
                    displayOrder = image.DisplayOrder
                }).ToList()
            });
        }

        return Ok(new
        {
            totalRecords = records.Count,
            records
        });
    }
}
