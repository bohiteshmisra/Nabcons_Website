
using Microsoft.Extensions.Options;
using MongoDB.Bson;
using MongoDB.Driver;
using NABCONS.Api.Configuration;
using NABCONS.Api.Models;
using NABCONS.Api.Models.Gallery;
using NABCONS.Api.Models.AnnualReports;
using NABCONS.Api.Models.InternationalPublications;
namespace NABCONS.Api.Data;


public class MongoDbContext
{
    private readonly IMongoDatabase _database;

    public MongoDbContext(IOptions<MongoDbSettings> settings)
    {
        var mongoClient = new MongoClient(settings.Value.ConnectionString);
        _database = mongoClient.GetDatabase(settings.Value.DatabaseName);
    }

    public IMongoCollection<T> GetCollection<T>(string name)
        => _database.GetCollection<T>(name);

    public void Ping()
    {
        _database.RunCommand<BsonDocument>(new BsonDocument("ping", 1));
    }

    public async Task EnsureIndexesAsync()
    {
        var users = GetCollection<CmsUser>("Users");

        var emailIndex = new CreateIndexModel<CmsUser>(
            Builders<CmsUser>.IndexKeys
                .Ascending(x => x.Email),
            new CreateIndexOptions
            {
                Unique = true,
                Name = "UX_Users_Email"
            }
        );

        await users.Indexes.CreateOneAsync(emailIndex);
        var contents = GetCollection<CmsContent>("Contents");

        var slugIndex = new CreateIndexModel<CmsContent>(
        Builders<CmsContent>.IndexKeys
        .Ascending(x => x.ContentType)
        .Ascending(x => x.Slug),
        new CreateIndexOptions
        {
            Unique = true,
            Name = "UX_Contents_ContentType_Slug"
        }
);

        await contents.Indexes.CreateOneAsync(slugIndex);
        // Gallery sections collection
var gallerySections = GetCollection<GallerySection>("GallerySections");

var gallerySlugIndex = new CreateIndexModel<GallerySection>(
    Builders<GallerySection>.IndexKeys
        .Ascending(x => x.Slug),
    new CreateIndexOptions
    {
        Unique = true,
        Name = "UX_GallerySections_Slug"
    }
);

await gallerySections.Indexes.CreateOneAsync(gallerySlugIndex);

// Gallery images collection
var galleryImages = GetCollection<GalleryImage>("GalleryImages");

var galleryImageSectionIndex = new CreateIndexModel<GalleryImage>(
    Builders<GalleryImage>.IndexKeys
        .Ascending(x => x.SectionId)
        .Ascending(x => x.DisplayOrder),
    new CreateIndexOptions
    {
        Name = "IX_GalleryImages_SectionId_DisplayOrder"
    }
);

await galleryImages.Indexes.CreateOneAsync(galleryImageSectionIndex);
// Annual Reports collection
var annualReports = GetCollection<AnnualReport>("AnnualReports");

// Index for report year and display order
var annualReportIndex = new CreateIndexModel<AnnualReport>(
    Builders<AnnualReport>.IndexKeys
        .Ascending(x => x.ReportYear)
        .Ascending(x => x.DisplayOrder),
    new CreateIndexOptions
    {
        Name = "IX_AnnualReports_ReportYear_DisplayOrder"
    }
);

await annualReports.Indexes.CreateOneAsync(annualReportIndex);
// International Publications collection
var internationalPublications =
    GetCollection<InternationalPublication>("InternationalPublications");

var internationalPublicationIndex =
    new CreateIndexModel<InternationalPublication>(
        Builders<InternationalPublication>.IndexKeys
            .Ascending(x => x.PublicationDate)
            .Ascending(x => x.DisplayOrder),
        new CreateIndexOptions
        {
            Name = "IX_InternationalPublications_PublicationDate_DisplayOrder"
        });

await internationalPublications.Indexes.CreateOneAsync(
    internationalPublicationIndex);
    }
}
