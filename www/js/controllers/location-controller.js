(function () {
  'use strict';
  var app= angular.module('traipse');

app.controller('LocationCtrl', function(
  $scope, $state, $stateParams, $window, $http, $localStorage, $timeout,
  $ionicHistory, $ionicModal, $ionicPopup, $ionicPlatform, $ionicNavBarDelegate,
  TraipseData, MyData, AccountData, idFilter, idsFilter) {

  $scope.$storage = $localStorage;

  $ionicNavBarDelegate.showBackButton(false);

  $scope.goBack = function() {
    $ionicHistory.goBack();
  };

  // get location data with given ID
  $scope.location = idFilter($scope.$storage.traipseData.locations, $stateParams.locationId);

  console.log($scope.location);

  $scope.hasAvailability = (typeof $scope.location.availability=='object');
  var day_names = ['Sun','Mon','Tues','Wed','Thurs','Fri','Sat'];
  
  // get location's challenges
  if ($scope.location.challenges) {
    $scope.challenges = idsFilter($scope.$storage.traipseData.challenges, $scope.location.challenges);
  }
  else {
    $scope.challenges = {};
  }

  // produce availability text block from array data
  var parseTime = function(t) {
    var suffix;
    var parts = t.split(':');
    parts[0] = parseInt(parts[0]);
    if(parts[0] >= 12) {
      suffix = "PM";
    } else {
      suffix = "AM";
    }
    if(parts[0] > 12) {
      parts[0] = parts[0]-12;
    }
    if(parts[0] == 0) {
      parts[0] = 12;
    }
    return parts[0].toString()+":"+parts[1]+suffix;
  };

  // turns the availability data arrays into human-friendly text!
  var generateAvailability = function(avail) {
    var consolidated = [];//for collapsing days/hours into something good for presentation

    //subroutine for updating the consolidated array...
    function updateConsolidated(day,times) {
      //add this day/time set to consolidated, either as new 
      //or update existing
      for(var i=0;i<consolidated.length;i++) {
        //JSON.stringify hack to check array equality will work in this case,
        //but isn't a good general practice!
        if(JSON.stringify(consolidated[i].times) == JSON.stringify(times)) {
          consolidated[i].days.push(day);
          consolidated[i].days.sort();
          return;//stop now
        }
      }
      //not found, so add
      consolidated.push({times: times, days: [day]});
    }

    for(var i=0;i<avail.length;i++) {
      updateConsolidated(avail[i][0],avail[i].slice(1));
    }

    // sort into day-of-week order based on first day in each element
    consolidated.sort(function(a,b) {
      if(a.days[0] < b.days[0]) return -1;
      if(a.days[0] > b.days[0]) return 1;
      return 0;
    });

    // now collapse again based on *days*
    var to_remove = [];
    for(var i=consolidated.length-1; i>0; i--) {
      if(consolidated[i-1] && (JSON.stringify(consolidated[i].days) == JSON.stringify(consolidated[i-1].days))) {
        // collapse together
        consolidated[i-1].times = consolidated[i-1].times.concat(consolidated[i].times);
        to_remove.push(i);
      }
    }

    // finally, splice out extra elements
    for(var i=0; i<to_remove.length; i++) {
      consolidated.splice(to_remove[i],1);
    }

    // final out text var
    var out = "";
    for(var i=0;i<consolidated.length;i++) {
      var last_day = -999;
      for(var j=0;j<consolidated[i].days.length;j++) {
        var day = consolidated[i].days[j];
        // make day text
        if(j==0) { //start
          out = out + day_names[day] + "-"; //ASSUMES next day will be sequential to start
        } else if(day == last_day+1) {
          //nothing
        } else { 
          //var out_save = out.substring(0,out.length-1);
          out = out + day_names[consolidated[i].days[j-1]] + "," + day_names[day] + "-"; //not sequential, remove '-' and replace with ',<next_day>-'
        }
        last_day = day;
      }

      //if last day was sequential, add to out (after '-')
      if(consolidated[i].days[consolidated[i].days.length-2] == last_day-1) {
        out = out + day_names[consolidated[i].days[consolidated[i].days.length-1]];
      } else {
        //remove trailing '-'
        out = out.substring(0,out.length-1);
      }

      out = out + ": ";

      //parse times
      for(var j=0;j<consolidated[i].times.length;j++) {
        out = out + parseTime(consolidated[i].times[j]);
        if(j%2 == 1) {
          out = out + ", ";
        } else {
          out = out+"-";
        }
      }

      //remove trailing ", "
      out = out.substring(0,out.length-2);
      //add ; to separate next day
      out = out + "; ";
    }

    //remove trailing "; "
    out = out.substring(0,out.length-2);

    return out;
  };
  // end availability parsing...

  if($scope.hasAvailability) {
    $scope.availabilityText = generateAvailability($scope.location.availability);
  }

  // open directions in external app
  // An alert dialog
  $scope.showAlert = function(title, message) {
    var alertPopup = $ionicPopup.alert({
      title: title,
      template: message
    });
    alertPopup.then(function(res) {
      console.log('Alert fired');
    });
  };

  $timeout(function(){
    if ($scope.location.imageCached){
      var targetId = '#image-location';
      var target = angular.element(document.querySelector(targetId));

      ImgCache.cacheFile(target.attr('src'), function () {
        ImgCache.useCachedFile(target, function () {
          console.log('now using local copy');
        }, function(){
          console.log('could not load from cache');
        })
      });
    }
  }, 300);

  // --------------------------------------------------------------------------

  $scope.openMapApp = function() {
    var geoUrl;
    var mapLoc;
    if ($ionicPlatform.is('android')) {
      // this one goes straight into navigation - not actually what we want
      //geoUrl = 'google.navigation:q=' + $scope.location.lat.toString() + ',' + $scope.location.lng.toString() + '&mode=w';
      //geoUrl = 'geo:0,0?daddr=' + $scope.location.lat.toString() + ',' + $scope.location.lng.toString() + '&dirflg=w';

      // this will be opened by Google Maps if it's installed, otherwise the user will
      // get a web-based Maps nav view. 
      geoUrl = 'https://www.google.com/maps/dir/My+Location/' + $scope.location.lat.toString() + ',' + $scope.location.lng.toString() + '/data=!4m2!4m1!3e2';
      // /data=!4m2!4m1!3e2 == walking
      mapLoc = '_system';
      console.log('navigate using: '+geoUrl);
      $window.open(geoUrl, mapLoc);
    } else if ($ionicPlatform.is('ios')) {
      var scheme = 'comgooglemaps-x-callback://';
      appAvailability.check(scheme,
        function() {
          //launch Google maps
          geoUrl = scheme + '?daddr=' + $scope.location.lat.toString() + ',' + $scope.location.lng.toString() + '&directionsmode=walking&x-source=Traipse&x-success=go-traipse://?resume=1';
          console.log('navigate using: '+geoUrl);
          $window.open(geoUrl, mapLoc);
        },
        function() {
          //launch system default maps app and hope for the best
          //https://developer.apple.com/library/ios/featuredarticles/iPhoneURLScheme_Reference/MapLinks/MapLinks.html
          geoUrl = 'maps:daddr=' + $scope.location.lat.toString() + ',' + $scope.location.lng.toString();
          console.log('navigate using: '+geoUrl);
          $window.open(geoUrl, mapLoc);
        }
      );
    }

    // $ionicPlatform.ready(function() {
    //   directions.navigateTo($scope.location.lat, $scope.location.lng);
    //   directions.navigateToAddress($scope.location.address);
    // });


    // track if directions were requested
    mixpanel.track("requested directions", {
      location: $scope.location.name
    });

  };

  // --------------------------------------------------------------------------

  // initialize user submitted data
  $scope.submissionData = {
    submission: ''
  };

  // rating
  $scope.tempData = {};
  $scope.tempData.rate = 0;
  $scope.max = 5;
  $scope.isReadonly = false;

  // --------------------------------------------------------------------------

  // share via Twitter
  $scope.shareTwitter = function() {
    var shareMessage = "I just completed a Traipse challenge at " + $scope.location.name + "! @TraipseApp";
    if (typeof $scope.location.twitter == 'string' && $scope.location.twitter.length > 0) {
      shareMessage = shareMessage + " " + $scope.location.twitter;

      // track if traipse challenge has been shared via twitter
      mixpanel.track("twitter share", {
        location: $scope.location.name
      });
    }

    //see if there's also a twitter thing on the tour
    if($stateParams.tourId != -1 && $stateParams.tourId) {
        var tour = idFilter($scope.$storage.traipseData.tours, $stateParams.tourId);
        console.log(tour);
        if(typeof tour.twitter == 'string' && tour.twitter.length > 0) {
          shareMessage = shareMessage + " " + tour.twitter;
        }
    }

    var shareLink = "http://traipse.co";

    //hack for in-browser testing
    if(!window.plugins) {
      window.plugins = {};
    }
    if(!window.plugins.socialsharing) {
      window.plugins.socialsharing = {
        shareViaTwitter: function(shareMessage, img, shareLink) {
          console.log('got share request! message: '+shareMessage+', link: '+shareLink);
        }
      };
    }

    window.plugins.socialsharing.shareViaTwitter(shareMessage, null /* img */, shareLink);
  };

  $scope.shareFacebook = function() {
    var shareMessage = "I just completed a Traipse challenge at " + $scope.location.name + "! @TraipseApp";
    var shareLink = "http://traipse.co";
    window.plugins.socialsharing.shareViaFacebook(shareMessage, null /* img */, shareLink, function() {console.log('share ok')}, function(errormsg){console.log(errormsg)});
  };

  // --------------------------------------------------------------------------

  // challenge modal functions
  $ionicModal.fromTemplateUrl('templates/location-challenge-modal.html', {
    scope: $scope,
    animation: 'slide-in-up'
  }).then(function(modal) {
    $scope.challengeModal = modal;
  });
  $scope.openChallengeModal = function(challenge) {
    console.log(challenge);
    mixpanel.track("challenge viewed", {challenge: challenge});
    $scope.modalChallenge = challenge;
    // get challenge's hints
    if (challenge.hints) {
      $scope.hints = idsFilter($scope.$storage.traipseData.hints, challenge.hints);
    }
    else {
      $scope.hints = {};
    }
    $scope.challengeModal.show();
  };
  $scope.closeChallengeModal = function() {
    $scope.challengeModal.hide();
  };

  // --------------------------------------------------------------------------

  $scope.revealHint = function(hint){
    MyData.addHint(hint.id).then(function(){
      console.log('submit that a hint was used to the server');
      console.log(hint.body);

      // track if a hint has been used
      mixpanel.track("hint used", {
        location: $scope.location.name,
        hint: hint.body
      });

      // deduct points
      MyData.addPoints(-2);
    });
  };

  $scope.submitChallenge = function(challenge){
    // check if any hints left (exclude bonus hints)
    var hintsLeft = false;
    for (var i = 0; i < challenge.hints.length; i++) {
      var hint = idFilter($scope.$storage.traipseData.hints, challenge.hints[i]);
      // only check hints that are not for the bonus round
      if (hint.bonus == false) {
        if (_.indexOf($scope.$storage.myData.hints, challenge.hints[i]) == -1) {
          hintsLeft = true;
        }
      }
    }

    $scope.submissionData.submission = $scope.submissionData.submission.toLowerCase();
    if ($scope.submissionData.submission == '') {
      // do nothing, empty submission so probably an accidental click
      console.log('do nothing, submission empty');
    }
    else {      
      var submissionText = $scope.submissionData.submission;

      console.log('submit submission to the server', submissionText);

      MyData.submitAnswer(submissionText, challenge).then(function(res){
        // if correct
        if (challenge.solutions.indexOf($scope.submissionData.submission) > -1) {
          MyData.addChallenge(challenge.id);

          if (challenge.success_text) {
            $scope.showAlert('Challenge Complete', challenge.success_text);

            MyData.addLocation($scope.location.id);

            // track if a challenge has been completed
            mixpanel.track("challenge completed", {
              location: $scope.location.name,
              challenge: $scope.modalChallenge.question,
              submission: submissionText
            });
          }
          else {
            $scope.showAlert('Challenge Complete', 'Way to go! That\'s the correct answer. You can now Traipse on to the next stop!');
            // track if a challenge has been completed
            mixpanel.track("challenge completed", {
              location: $scope.location.name,
              challenge: $scope.modalChallenge.question,
              submission: submissionText
            });
          }
          // unlock challenge hint
          for (var i = 0; i < challenge.hints.length; i++) {
            var hint = idFilter(TraipseData.all().hints, challenge.hints[i]);
            if (hint.bonus) {
              MyData.addHint(hint.id);
            }
          }

          // add points
          if (challenge.difficulty) {
            MyData.addPoints(2 * challenge.difficulty);
          }
          else {
            MyData.addPoints(2 * $scope.location.difficulty);
          }

          $scope.challengeModal.hide();
          $scope.submissionData.submission = '';

          // if complete, show rating modal
          if ($scope.locationComplete()) {
            $scope.openFinishModal();
          }

        }
        // if incorrect
        else {
          $scope.submissionData.submission = '';

          if (hintsLeft) {
            $scope.showAlert('Try Again', 'Sorry, that’s incorrect. Try getting a hint!');

            // track if a challenge was answered incorrectly and there is a hint remaining
            mixpanel.track("challenge answered incorrectly with hint remaining", {
              location: $scope.location.name,
              challenge: $scope.modalChallenge.question,
              submission: submissionText
            });
          }
          else {
            $scope.showAlert('Try Again', 'Sorry, this one\'s a toughie. If you can\'t come up with the right answer, you can go on to the next stop.');

            // track if a challenge was answered incorrectly and all hints have been used
            mixpanel.track("challenge answered incorrectly with no hints remaining", {
              location: $scope.location.name,
              challenge: $scope.modalChallenge.question,
              submission: submissionText
            });
          }

        }
      }) // end of MyData.submitAnswer
      
    }
  };

  // --------------------------------------------------------------------------

  // finish location modal
  $ionicModal.fromTemplateUrl('templates/location-finished-modal.html', {
    scope: $scope,
    animation: 'slide-in-up'
  }).then(function(modal) {
    $scope.finishModal = modal;
  });
  $scope.openFinishModal = function() {
    $scope.finishModal.show();

    if ($scope.location.completedImageCached){
      $timeout(function(){ // timeout to give modal time to render dom
        var targetId = '#image-completed';
        var target = angular.element(document.querySelector(targetId));

        ImgCache.cacheFile(target.attr('src'), function () {
          ImgCache.useCachedFile(target, function () {
            console.log('now using local copy');
          }, function(){
            console.log('could not load from cache');
          })
        });
      },300);
    }

  };
  $scope.closeFinishModal = function() {
    if ($scope.tempData.rate > 0) {
      console.log('user rated ' + $scope.tempData.rate.toString());
      
      MyData.submitRating($scope.location.id, $scope.tempData.rate);

      // track if a user submitted a rating
      mixpanel.track("location rated", {
        location: $scope.location.name,
        rating: $scope.tempData.rate
      });

    }
    $scope.finishModal.hide();
    $ionicHistory.goBack();
  };

  // --------------------------------------------------------------------------

  // function to check if user has completed all challenges for the location
  $scope.locationComplete = function() {
    var match = 0;

    for (var i = 0; i < $scope.location.challenges.length; i++) {
      if (MyData.all().challenges.indexOf($scope.location.challenges[i]) > -1) {
        match++;
      }
    }

    if ($scope.location.challenges.length == match) {
      // track if all challenges for a location have been completed
      mixpanel.track("location challenges all completed", {
        location: $scope.location.name
      });

      return true;

    }
    else {
      return false;
    }
  };

  // --------------------------------------------------------------------------

  //Cleanup the modals when we're done
  $scope.$on('$destroy', function() {
    $scope.finishModal.remove();
    $scope.challengeModal.remove();
  });

  // --------------------------------------------------------------------------

  // $scope.reportEmail = function(){
  //   $ionicPlatform.ready(function() {
  //     cordova.plugins.email.open({
  //         to:          ['darren@traipse.co'], // email addresses for TO field
  //         subject:    'Problem with ' + $scope.location.name, // subject of the email
  //         body:       '', // email body (for HTML, set isHtml to true)
  //         isHtml:    false, // indicats if the body is HTML or plain text
  //     }, callback, scope);
  //   });
  // };

});

}());
