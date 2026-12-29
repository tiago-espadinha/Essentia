/** The id of a folder's "⋯"; encoded, since a name may have spaces. */
export const folderMenuId = (folder: string) => `folder-menu-${encodeURIComponent(folder)}`
