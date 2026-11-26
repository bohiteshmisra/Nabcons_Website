using System.ComponentModel.DataAnnotations;

namespace NABCONS.Api.Models;

public class SubmitContentRequest
{
    [StringLength(500)]
    public string? Comment { get; set; }
}