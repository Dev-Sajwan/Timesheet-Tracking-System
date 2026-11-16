namespace Domain.Entities
{
    public class ProfilePermissionSet
    {
        public int ProfileId { get; set; }
        public Profile Profile { get; set; } = null!;

        public int PermissionSetId { get; set; }
        public PermissionSet PermissionSet { get; set; } = null!;
    }
}
