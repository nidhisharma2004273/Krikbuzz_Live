
from django.conf import settings
from django.db import models
from django.db.models import Q
from django.core.validators import RegexValidator

# =====================================================
# 1. USER PROFILE
# =====================================================

class UserProfile(models.Model):

    GENDER_CHOICES = (
        ("MALE", "Male"),
        ("FEMALE", "Female"),
        ("OTHER", "Other"),
        ("PREFER_NOT_TO_SAY", "Prefer not to say"),
    )

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="profile"
    )

    phone_number = models.CharField(
        max_length=15,
        unique=True,
        validators=[
            RegexValidator(
                regex=r"^\+?[0-9]{10,15}$",
                message="Enter a valid mobile number."
            )
        ],
        null=True,
        blank=True
    )

    gender = models.CharField(
        max_length=20,
        choices=GENDER_CHOICES,
        blank=True,
        null=True
    )

    date_of_birth = models.DateField(
        blank=True,
        null=True
    )

    profile_image = models.ImageField(
        upload_to="profile_images/",
        blank=True,
        null=True
    )
    updated_at = models.DateTimeField(auto_now=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.user.username



# =====================================================
# 2. TEAM
# =====================================================


class Team(models.Model):

    name = models.CharField(max_length=100)
    short_name = models.CharField(max_length=10, unique=True)
    logo = models.ImageField(
        upload_to="teams/",
        blank=True,
        null=True
    )

    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.short_name


# =====================================================
# 3. PLAYER
# =====================================================

class Player(models.Model):

    team = models.ForeignKey(
        Team,
        on_delete=models.CASCADE,
        related_name="players"
    )

    name = models.CharField(max_length=100)

    role = models.CharField(
        max_length=30,
        blank=True,
        null=True
    )

    is_active = models.BooleanField(default=True)

    def __str__(self):
        return f"{self.name} ({self.team.short_name})"


# =====================================================
# 4. MATCH
# =====================================================

class Match(models.Model):

    STATUS_CHOICES = (
        ("UPCOMING", "Upcoming"),
        ("LIVE", "Live"),
        ("COMPLETED", "Completed"),
        ("ABANDONED", "Abandoned"),
    )

    match_id = models.CharField(
        max_length=50,
        unique=True
    )

    title = models.CharField(max_length=200)

    team_a = models.ForeignKey(
        Team,
        on_delete=models.PROTECT,
        related_name="home_matches"
    )

    team_b = models.ForeignKey(
        Team,
        on_delete=models.PROTECT,
        related_name="away_matches"
    )

    venue = models.CharField(
        max_length=200,
        blank=True
    )

    match_date = models.DateTimeField(
        blank=True,
        null=True
    )

    total_overs = models.PositiveIntegerField(default=20)

    status = models.CharField(
        max_length=15,
        choices=STATUS_CHOICES,
        default="UPCOMING"
    )

    toss_winner = models.ForeignKey(
        Team,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="toss_won_matches"
    )

    toss_decision = models.CharField(
        max_length=20,
        blank=True,
        null=True
    )

    winner = models.ForeignKey(
        Team,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="won_matches"
    )

    result_text = models.CharField(
        max_length=255,
        blank=True
    )

    is_demo = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.title


# =====================================================
# 5. INNINGS
# =====================================================

class Innings(models.Model):

    match = models.ForeignKey(
        Match,
        on_delete=models.CASCADE,
        related_name="innings"
    )

    innings_number = models.PositiveSmallIntegerField()

    batting_team = models.ForeignKey(
        Team,
        on_delete=models.PROTECT,
        related_name="batting_innings"
    )

    bowling_team = models.ForeignKey(
        Team,
        on_delete=models.PROTECT,
        related_name="bowling_innings"
    )

    target_runs = models.PositiveIntegerField(
        null=True,
        blank=True
    )

    is_completed = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["innings_number"]
        constraints = [
            models.UniqueConstraint(
                fields=["match", "innings_number"],
                name="unique_match_innings"
            )
        ]

    def __str__(self):
        return f"{self.match.match_id} - Innings {self.innings_number}"


# =====================================================
# 6. BALL-BY-BALL RECORD
# =====================================================

class Ball(models.Model):

    innings = models.ForeignKey(
        Innings,
        on_delete=models.CASCADE,
        related_name="balls"
    )

    # Monotonically increasing sequence for the match.
    seq = models.PositiveBigIntegerField()

    over_number = models.PositiveIntegerField()
    ball_number = models.PositiveSmallIntegerField()

    batter = models.ForeignKey(
        Player,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="balls_faced"
    )

    non_striker = models.ForeignKey(
        Player,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="non_striker_balls"
    )

    bowler = models.ForeignKey(
        Player,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="balls_bowled"
    )

    runs_batter = models.PositiveSmallIntegerField(default=0)
    runs_extras = models.PositiveSmallIntegerField(default=0)
    total_runs = models.PositiveSmallIntegerField(default=0)

    EXTRA_CHOICES = (
        ("NONE", "None"),
        ("WIDE", "Wide"),
        ("NO_BALL", "No Ball"),
        ("BYE", "Bye"),
        ("LEG_BYE", "Leg Bye"),
        ("PENALTY", "Penalty"),
    )

    extra_type = models.CharField(
        max_length=15,
        choices=EXTRA_CHOICES,
        default="NONE"
    )

    is_legal_delivery = models.BooleanField(default=True)

    is_wicket = models.BooleanField(default=False)

    wicket_type = models.CharField(
        max_length=30,
        blank=True,
        null=True
    )

    dismissed_player = models.ForeignKey(
        Player,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="dismissals"
    )

    commentary = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["seq"]
        constraints = [
            models.UniqueConstraint(
                fields=["innings", "seq"],
                name="unique_innings_ball_sequence"
            )
        ]

    def __str__(self):
        return (
            f"{self.innings.match.match_id} - "
            f"Seq {self.seq} - "
            f"{self.over_number}.{self.ball_number}"
        )


# =====================================================
# 7. OVER PREDICTION
# =====================================================

class Prediction(models.Model):

    BUCKET_CHOICES = (
        ("0_5", "0-5 Runs"),
        ("6_10", "6-10 Runs"),
        ("11_PLUS", "11+ Runs"),
    )

    innings = models.ForeignKey(
        Innings,
        on_delete=models.CASCADE,
        related_name="predictions"
    )

    over_number = models.PositiveIntegerField()

    is_locked = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)
    locked_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["innings", "over_number"],
                name="unique_prediction_per_over"
            )
        ]

    def __str__(self):
        return f"{self.innings} - Over {self.over_number}"


# =====================================================
# 8. USER PREDICTION ENTRY
# =====================================================

class PredictionEntry(models.Model):

    prediction = models.ForeignKey(
        Prediction,
        on_delete=models.CASCADE,
        related_name="entries"
    )

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="prediction_entries"
    )

    selected_bucket = models.CharField(
        max_length=10,
        choices=Prediction.BUCKET_CHOICES
    )

    actual_bucket = models.CharField(
        max_length=10,
        choices=Prediction.BUCKET_CHOICES,
        blank=True,
        null=True
    )

    points = models.PositiveIntegerField(default=0)

    is_scored = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["prediction", "user"],
                name="one_prediction_per_user_per_over"
            )
        ]

    def __str__(self):
        return f"{self.user.username} - {self.selected_bucket}"


# =====================================================
# 9. FAN CHAT
# =====================================================

class ChatMessage(models.Model):

    match = models.ForeignKey(
        Match,
        on_delete=models.CASCADE,
        related_name="chat_messages"
    )

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="match_chat_messages"
    )

    message = models.TextField(max_length=500)

    is_approved = models.BooleanField(default=False)

    is_blocked = models.BooleanField(default=False)

    moderation_reason = models.CharField(
        max_length=255,
        blank=True
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at"]

    def __str__(self):
        return f"{self.user.username} - {self.match.match_id}"


# =====================================================
# 10. AI BALL COMMENTARY
# =====================================================

class BallCommentary(models.Model):

    ball = models.OneToOneField(
        Ball,
        on_delete=models.CASCADE,
        related_name="ai_commentary"
    )

    commentary = models.TextField()

    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"AI Commentary - Ball {self.ball.seq}"


# =====================================================
# 11. ASK THE MATCH AI CONVERSATION
# =====================================================

class MatchAIConversation(models.Model):

    match = models.ForeignKey(
        Match,
        on_delete=models.CASCADE,
        related_name="ai_conversations"
    )

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="match_ai_conversations"
    )

    question = models.TextField()

    answer = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.user.username} - {self.match.match_id}"