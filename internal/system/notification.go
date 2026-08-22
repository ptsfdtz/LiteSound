package system

import toast "git.sr.ht/~jackmordaunt/go-toast/v2"

func ShowPlaybackNotification(track string) error {
	if track == "" {
		return nil
	}
	notification := toast.Notification{
		AppID: "LiteSound",
		Title: "LiteSound",
		Body:  track,
	}
	return notification.Push()
}
