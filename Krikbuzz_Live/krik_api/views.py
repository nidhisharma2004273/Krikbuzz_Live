from django.shortcuts import render
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.core.exceptions import FieldError
# Create your views here.
from django.http import JsonResponse
from django.views.decorators.http import require_GET

from django.http import JsonResponse
from django.views.decorators.http import require_GET
from .models import*


@require_GET
def get_match_balls(request, match_id):

    try:
        since = int(request.GET.get("since", 0))

        if since < 0:
            return JsonResponse({
                "status": False,
                "message": "since cannot be negative"
            }, status=400)

        balls = Ball.objects.filter(
            innings__match__match_id=match_id,
            seq__gt=since
        ).select_related(
            "innings",
            "innings__match",
            "batter",
            "non_striker",
            "bowler",
            "dismissed_player"
        ).order_by("seq")

        data = []

        for ball in balls:
            data.append({
                "seq": ball.seq,
                "innings": ball.innings.innings_number,
                "over": ball.over_number,
                "ball": ball.ball_number,
                "batter": ball.batter.name if ball.batter else None,
                "bowler": ball.bowler.name if ball.bowler else None,
                "runs_batter": ball.runs_batter,
                "runs_extras": ball.runs_extras,
                "total_runs": ball.total_runs,
                "extra_type": ball.extra_type,
                "is_wicket": ball.is_wicket,
                "wicket_type": ball.wicket_type,
                "commentary": ball.commentary,
            })

        return JsonResponse({
            "status": True,
            "match_id": match_id,
            "balls": data,
            "last_seq": data[-1]["seq"] if data else since
        })

    except ValueError:
        return JsonResponse({
            "status": False,
            "message": "Invalid since parameter"
        }, status=400)